import { sum } from '@arkham/util';
import {
  cardsInZones,
  currentCard,
  enemiesMatching,
  isRemembered,
  locationOfCard,
  locationsMatching,
  matchesStats,
  keysControlledBy,
  type AbilityCondition,
  type CardAction,
  type CardCode,
  type CardFilter,
  type CardInstance,
  type Event,
  type InstanceId,
  type Key,
  type PlayTable,
  type TokenKind,
  type Zone,
} from '@arkham/engine';

/**
 * What the current act's objective asks of the investigators, read from the act's abilities that
 * advance it: the locations to reach ("when an investigator enters the Ritual Site", "each
 * investigator is at the Miskatonic Quad") and the enemies to defeat, by card or trait ("when the
 * Ghoul Priest is defeated", "6 Cultist enemies in the victory display"). The lookahead bot plays
 * towards it (`objectivePoints`), as the clues alone advance no such act.
 */
export interface ActObjective {
  readonly locations: readonly CardFilter[];
  readonly enemies: readonly CardFilter[];
}

/**
 * The objective of the act current on `table`; `undefined` when it names neither a location nor an
 * enemy (an act its clues advance, or none in play).
 */
export function actObjective(table: PlayTable): ActObjective | undefined {
  const act = currentCard(table.state, 'act');
  const abilities = act ? (table.ctx.cards.get(act.code)?.abilities ?? []) : [];
  const advancing = abilities.filter(({ effects }) =>
    effects.some((effect) => effect.type === 'Advance' && effect.deck === 'act'),
  );
  const locations: CardFilter[] = [];
  const enemies: CardFilter[] = [];
  for (const { window, condition } of advancing) {
    if (window.on === 'entered' && window.filter) locations.push(window.filter);
    if (window.on === 'defeated' && window.filter) enemies.push(window.filter);
    if (window.on === 'addedToVictoryDisplay' && condition?.kind === 'countOf') {
      const trait = 'trait' in condition.of ? condition.of.trait : undefined;
      if (trait) enemies.push({ trait });
    }
  }
  const actActions = act ? (table.ctx.cards.get(act.code)?.actions ?? []) : [];
  for (const { condition, effects } of [...advancing, ...actActions]) {
    if (condition && effects.some((effect) => effect.type === 'Advance' && effect.deck === 'act'))
      locations.push(...gatheringPlaces(condition));
  }
  if (resigningAdvancesAct(table)) locations.push(...resignLocations(table));
  locations.push(...tokenObjectiveLocations(table), ...factObjectiveLocations(table));
  return locations.length + enemies.length > 0 ? { locations, enemies } : undefined;
}

/**
 * The locations in play on `table` whose card offers "[action] Resign." (In Too Deep's Railroad
 * Station, The Pit of Despair's Sealed Exit): where an escape by resigning leads. A resign that asks
 * for a key nobody holds ("If an investigator at Sealed Exit controls the green key: Resign") leads
 * to the locations whose action hands that key out instead (the Altar to Dagon's green key), as
 * the way out lies through them.
 */
function resignLocations(table: PlayTable): CardFilter[] {
  const exits = locationActions(table).filter(({ action }) => action.designator === 'resign');
  const missing = exits.flatMap(({ action }) => missingKey(table, action) ?? []);
  if (missing.length < exits.length) return exits.map(({ code }) => ({ code }));
  return locationActions(table)
    .filter(({ action }) =>
      action.effects.some(
        (effect) =>
          effect.type === 'MoveKey' &&
          effect.to.kind === 'investigator' &&
          typeof effect.key === 'string' &&
          missing.includes(effect.key),
      ),
    )
    .map(({ code }) => ({ code }));
}

/** Each card action of the locations in play on `table`, with the location's code. */
function locationActions(table: PlayTable): { code: CardCode; action: CardAction }[] {
  return table.board.locations.flatMap(({ id }) => {
    const code = table.state.cards[id]?.code;
    if (code === undefined) return [];
    return (table.ctx.cards.get(code)?.actions ?? []).map((action) => ({ code, action }));
  });
}

/**
 * The key `action`'s condition asks an investigator to control ("controls the green key") while no
 * investigator on `table` does, if any.
 */
function missingKey(table: PlayTable, action: CardAction): Key | undefined {
  const { condition } = action;
  if (condition?.kind !== 'valueOf' || condition.value.kind !== 'keys') return undefined;
  const { key } = condition.value;
  if (key === undefined) return undefined;
  const held = table.board.investigators.some(({ id }) =>
    keysControlledBy(table.state, id).includes(key),
  );
  return held ? undefined : key;
}

/**
 * Whether the investigators on `table` can escape now: resigning advances the act
 * (`resigningAdvancesAct`) and a resign location takes them without a key they still have to
 * find. Until then the clues a key costs are still worth gathering.
 */
export function canEscape(table: PlayTable): boolean {
  if (!resigningAdvancesAct(table)) return false;
  return locationActions(table).some(
    ({ action }) => action.designator === 'resign' && missingKey(table, action) === undefined,
  );
}

/**
 * The locations `condition`, or one it combines, asks every investigator to be at ("If each
 * surviving investigator is at the Descent to Yoth … you may advance", `eachInvestigatorIsAt`: no
 * investigator anywhere else), read off an act ability or act action that advances the act.
 */
function gatheringPlaces(condition: AbilityCondition): CardFilter[] {
  switch (condition.kind) {
    case 'allOf':
    case 'anyOf':
      return condition.conditions.flatMap(gatheringPlaces);
    case 'countOf': {
      const { of } = condition;
      const place = 'notAt' in of ? of.notAt : undefined;
      return condition.max === 0 &&
        'ref' in of &&
        of.ref === 'eachInvestigator' &&
        place !== undefined &&
        typeof place === 'object' &&
        'ref' in place &&
        place.ref === 'onlyCopy'
        ? [{ code: place.code }]
        : [];
    }
    default:
      return [];
  }
}

/**
 * Whether resigning is how the current act on `table` advances: an ability that advances it once
 * every investigator has left and at least one resigned (In Too Deep's and The Pit of Despair's
 * escapes), so the bots resign there rather than fight on.
 */
export function resigningAdvancesAct(table: PlayTable): boolean {
  const act = currentCard(table.state, 'act');
  const abilities = act ? (table.ctx.cards.get(act.code)?.abilities ?? []) : [];
  return abilities.some(
    ({ window, effects, condition }) =>
      window.on === 'eliminated' &&
      effects.some((effect) => effect.type === 'Advance' && effect.deck === 'act') &&
      condition !== undefined &&
      asksForResigned(condition),
  );
}

/** Whether `condition`, or one it combines, asks that the investigators left by resigning. */
function asksForResigned(condition: AbilityCondition): boolean {
  if (condition.kind === 'left') return condition.status === 'resigned';
  return condition.kind === 'allOf' && condition.conditions.some(asksForResigned);
}

/**
 * Whether only the players can advance the current act on `table`: no clues advance it
 * (`ActView.advance`) and nothing on its card does ("if a single investigator spends the requisite
 * number of clues", Witch Hauntings), so the app leaves it to the advance button. The superman
 * style presses it (`playerStep`), as such an act is no objective the bots could play towards.
 * Never the last act: advancing that asks the players for the resolution, which would let the
 * style pick any ending instead of playing to one.
 */
export function actAdvancesOnlyByHand(table: PlayTable): boolean {
  const act = currentCard(table.state, 'act');
  const view = table.board.act;
  if (!act || !view || view.advance) return false;
  const deck: Zone =
    view.number === undefined ? { kind: 'actDeck' } : { kind: 'actDeck', number: view.number };
  const last = cardsInZones(table.ctx, table.state, [deck], {}).length <= 1;
  return (
    !last &&
    !holdsEffect(
      table.ctx.cards.get(act.code),
      (effect) => effect['type'] === 'Advance' && effect['deck'] === 'act',
    )
  );
}

/**
 * Whether the investigator whose turn it is on `table` had better resign with their last action
 * of the round: the current agenda is the last of its deck, the doom the next mythos phase places
 * reaches its threshold, and its advance defeats the investigators (Threads of Fate's Hidden
 * Entanglements). A player leaves then, as resigning keeps what the game achieved for the
 * no-resolution ending, which such scenarios grade by the progress made, while staying only adds
 * the defeat's trauma. The last action, so the round's other actions still make progress.
 */
export function retreatsNow(table: PlayTable): boolean {
  const { board } = table;
  const agenda = currentCard(table.state, 'agenda');
  const view = board.agenda;
  if (!agenda || !view?.threshold || board.turn === undefined) return false;
  const deck: Zone =
    view.number === undefined
      ? { kind: 'agendaDeck' }
      : { kind: 'agendaDeck', number: view.number };
  return (
    board.investigator(board.turn).actions <= 1 &&
    view.doomCounted + 1 >= view.threshold &&
    cardsInZones(table.ctx, table.state, [deck], {}).length <= 1 &&
    (table.ctx.cards.get(agenda.code)?.abilities ?? []).some(
      ({ window, effects }) =>
        window.on === 'advanced' &&
        holdsEffect(effects, (effect) => effect['type'] === 'DefeatInvestigator'),
    )
  );
}

/** Whether an effect `matches` accepts sits anywhere in `value`, nested effects included. */
function holdsEffect(
  value: unknown,
  matches: (effect: Readonly<Record<string, unknown>>) => boolean,
): boolean {
  if (Array.isArray(value)) return value.some((item) => holdsEffect(item, matches));
  if (typeof value !== 'object' || value === null) return false;
  const record = value as Readonly<Record<string, unknown>>;
  return matches(record) || Object.values(record).some((item) => holdsEffect(item, matches));
}

/**
 * How many hits a defeated objective enemy counts on top of the damage it had: defeating it is the
 * step the damage worked towards, so it must outweigh the damage that leaves play with it.
 */
const DEFEAT_HITS = 5;

/**
 * What a look ahead scores towards the act's objective (`objectivePoints`): a hit on an objective
 * enemy above the 4 any enemy's damage scores, a move closer above the 2 one closer to clues does.
 * On 240 realistic games of seed 5 they took Easy and Standard wins from 25 to 45 of 200; double
 * (20, -12) won 38 and half (5, -3) 30.
 */
const OBJECTIVE_POINTS = {
  hit: 10,
  move: -6,
  escape: 100,
  uncovered: 50,
  token: 20,
  fact: 50,
} as const;

/**
 * The points for the way `after` moved towards the objective of `before`'s act, with the `events`
 * logged in between: each damage dealt to an objective enemy and each defeat of one
 * (`DEFEAT_HITS`), and each move the investigators together came closer to the nearest objective
 * location or enemy, and each investigator who resigned where resigning advances the act
 * (`escape`, outweighing the look ahead's usual cost of a resign), and each objective enemy
 * brought out from beneath a location (`uncovered`, Smoke and Mirrors' hidden Elite cultists,
 * outweighing the clues the act's action spends on it), and each token placed towards an
 * objective on a card (`objectiveTokens`, `token`, outweighing the clues a group of two spends on
 * one). Only the tokens when the act names no location or enemy.
 */
export function objectivePoints(
  before: PlayTable,
  after: PlayTable,
  events: readonly Event[],
): number {
  const tokens =
    OBJECTIVE_POINTS.token * (objectiveTokens(after) - objectiveTokens(before)) +
    OBJECTIVE_POINTS.fact * (missingFacts(before).length - missingFacts(after, before).length);
  const objective = actObjective(before);
  if (!objective) return tokens;
  const targetsBefore = objectiveEnemies(before, objective);
  const defeated = events.flatMap((event) =>
    event.type === 'EnemyDefeated' ? [event.enemyId] : [],
  );
  const hits =
    damageOn(objectiveEnemies(after, objective)) -
    damageOn(targetsBefore.filter(({ id }) => !defeated.includes(id))) +
    DEFEAT_HITS * targetsBefore.filter(({ id }) => defeated.includes(id)).length;
  const escaped = resigningAdvancesAct(before)
    ? events.filter(({ type }) => type === 'InvestigatorResigned').length
    : 0;
  const uncovered = hiddenEnemies(before, objective) - hiddenEnemies(after, objective);
  return (
    tokens +
    OBJECTIVE_POINTS.uncovered * uncovered +
    OBJECTIVE_POINTS.escape * escaped +
    OBJECTIVE_POINTS.hit * hits +
    OBJECTIVE_POINTS.move *
      (movesToObjective(after, objective) - movesToObjective(before, objective))
  );
}

/**
 * How many tokens lie on the cards in play on `table` towards an objective that advances the act
 * once enough of them are on that card ("When there are 6 resources on the Mouth of K'n-yan,
 * advance", Heart of the Elders' pillars): a `tokensPlaced` ability on the current act or a
 * location, counting the token kind it asks for. Clues on the act itself are left out, as the
 * look ahead scores them already (`progress`).
 */
function objectiveTokens(table: PlayTable): number {
  return sum(tokenObjectiveHolders(table).map(({ card, token }) => card.tokens[token] ?? 0));
}

/**
 * The cards in play on `table` that advance the act once enough tokens of one kind lie on them
 * (`objectiveTokens`), each with that kind.
 */
function tokenObjectiveHolders(table: PlayTable): { card: CardInstance; token: TokenKind }[] {
  const act = currentCard(table.state, 'act');
  const holders = [
    ...(act ? [act] : []),
    ...table.board.locations.flatMap(({ id }) => table.state.cards[id] ?? []),
  ];
  return holders.flatMap((card) =>
    (table.ctx.cards.get(card.code)?.abilities ?? []).flatMap(({ window, condition, effects }) =>
      window.on === 'tokensPlaced' &&
      countsOwnTokens(condition) &&
      !(card === act && window.token === 'clue') &&
      effects.some((effect) => effect.type === 'Advance' && effect.deck === 'act')
        ? [{ card, token: window.token }]
        : [],
    ),
  );
}

/**
 * Whether `condition` counts the tokens on the card itself (`whenTokensOnSelf`), not those of
 * another card (`whenTokensOn`).
 */
function countsOwnTokens(condition: AbilityCondition | undefined): boolean {
  return (
    condition?.kind === 'valueOf' &&
    condition.value.kind === 'tokens' &&
    'ref' in condition.value.on &&
    condition.value.on.ref === 'self'
  );
}

/**
 * The locations that hold such an objective's tokens while the current act places them (Heart of
 * the Elders' Mouth of K'n-yan under act 2, whose action places a pillar there with the clues of
 * the investigators there): the group goes there. Under another act (act 1's search for clues)
 * the location is no goal, as nothing places its tokens yet.
 */
function tokenObjectiveLocations(table: PlayTable): CardFilter[] {
  const act = currentCard(table.state, 'act');
  const placed = new Set(
    (act ? (table.ctx.cards.get(act.code)?.actions ?? []) : []).flatMap(({ effects }) =>
      effects.flatMap((effect) =>
        effect.type === 'MoveTokens' && effect.from === 'pool' ? [effect.token] : [],
      ),
    ),
  );
  return tokenObjectiveHolders(table).flatMap(({ card, token }) =>
    card !== act && placed.has(token) ? [{ code: card.code }] : [],
  );
}

/**
 * The facts the current act on `table` advances on once the table remembers them ("Remember that
 * you found the process", The City of Archives' act 2 tasks: a `remembered` window whose
 * condition counts them) and that it doesn't remember yet; the act is `actOf`'s, by default
 * `table`'s own.
 */
function missingFacts(table: PlayTable, actOf: PlayTable = table): string[] {
  // Read off `actOf`'s act, so a look ahead that advances the act isn't charged the next act's
  // facts as missing.
  const act = currentCard(actOf.state, 'act');
  const abilities = act ? (table.ctx.cards.get(act.code)?.abilities ?? []) : [];
  const facts = abilities.flatMap(({ window, condition, effects }) =>
    window.on === 'remembered' &&
    condition !== undefined &&
    effects.some((effect) => effect.type === 'Advance' && effect.deck === 'act')
      ? factsAskedBy(condition)
      : [],
  );
  return [...new Set(facts)].filter((fact) => !isRemembered(table.state.meta, fact));
}

/** The facts `condition`, or one it combines, counts (`rememberedOf`). */
function factsAskedBy(condition: AbilityCondition): string[] {
  switch (condition.kind) {
    case 'valueOf':
      return condition.value.kind === 'remembered' ? [...condition.value.facts] : [];
    case 'allOf':
    case 'anyOf':
    case 'atLeastOf':
      return condition.conditions.flatMap(factsAskedBy);
    default:
      return [];
  }
}

/**
 * The locations whose own action lets the table remember a fact the act still waits for
 * (`missingFacts`): the Great Library's "found the process", the Interview Room's parley.
 */
function factObjectiveLocations(table: PlayTable): CardFilter[] {
  const missing = missingFacts(table);
  if (missing.length === 0) return [];
  return locationActions(table)
    .filter(({ action }) => remindersIn(action.effects).some((text) => missing.includes(text)))
    .map(({ code }) => ({ code }));
}

/**
 * The reminder texts anywhere in `value`: a fact is remembered deep inside an action's effects (a
 * skill test's `onPass`, a choice's option), whose shapes are too many to list one by one.
 */
function remindersIn(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap(remindersIn);
  if (typeof value !== 'object' || value === null) return [];
  const own =
    'type' in value &&
    value.type === 'AddReminder' &&
    'text' in value &&
    typeof value.text === 'string'
      ? [value.text]
      : [];
  return [...own, ...Object.values(value).flatMap(remindersIn)];
}

/** The enemies in play on `table` that the objective asks to defeat. */
function objectiveEnemies(table: PlayTable, objective: ActObjective): CardInstance[] {
  const ids = new Set(
    objective.enemies.flatMap((filter) =>
      enemiesMatching(table.ctx, table.state, filter).map(({ id }) => id),
    ),
  );
  return Object.values(table.state.cards).filter(({ id }) => ids.has(id));
}

/**
 * How many cards the objective asks to defeat lie beneath the locations in play on `table`, by
 * the objective's traits or card codes (the filters `actObjective` reads).
 */
function hiddenEnemies(table: PlayTable, objective: ActObjective): number {
  return hiddenEnemyHosts(table, objective).length;
}

/** The location each objective card beneath a location in play lies under, one entry per card. */
function hiddenEnemyHosts(table: PlayTable, objective: ActObjective): InstanceId[] {
  const locations = new Set(table.board.locations.map(({ id }) => id));
  return Object.values(table.state.cards).flatMap(({ zone, code }) =>
    zone.kind === 'beneath' &&
    locations.has(zone.hostId) &&
    objective.enemies.some((filter) => isObjectiveCard(table, code, filter))
      ? [zone.hostId]
      : [],
  );
}

/** Whether a card of `code` is one `filter` names, by what is printed on it (`matchesStats`). */
function isObjectiveCard(table: PlayTable, code: CardCode, filter: CardFilter): boolean {
  const stats = table.ctx.cards.get(code);
  return stats !== undefined && matchesStats(stats, filter);
}

function damageOn(enemies: readonly CardInstance[]): number {
  return sum(enemies.map(({ tokens }) => tokens.damage ?? 0));
}

/**
 * How many moves the active investigators have to make, together, to reach the nearest objective
 * location, objective enemy or location an objective enemy lies beneath each; one with no way to any counts none.
 */
function movesToObjective(table: PlayTable, objective: ActObjective): number {
  const { board, ctx, state } = table;
  const targets = new Set<InstanceId>([
    ...objective.locations.flatMap((filter) =>
      locationsMatching(ctx, state, filter).map(({ id }) => id),
    ),
    ...objectiveEnemies(table, objective).flatMap((enemy) => locationOfCard(state, enemy) ?? []),
    ...hiddenEnemyHosts(table, objective),
  ]);
  if (targets.size === 0) return 0;
  return sum(
    board.investigatorsInPlay.map(({ id }) => {
      const at = board.locationOf(id);
      return at === undefined
        ? 0
        : (movesPastBarriers(board, at, (location) => targets.has(location)) ?? 0);
    }),
  );
}

/**
 * The fewest moves from `from` to a `wanted` location, each barrier on the way counting as one
 * more (In Too Deep): removing a barrier then brings the investigators as much closer as a move
 * does, so the look ahead plays the parleys that clear the way. `undefined` when none is reachable.
 */
function movesPastBarriers(
  board: PlayTable['board'],
  from: InstanceId,
  wanted: (location: InstanceId) => boolean,
): number | undefined {
  const best = new Map<InstanceId, number>([[from, 0]]);
  const open: InstanceId[] = [from];
  const done = new Set<InstanceId>();
  while (open.length > 0) {
    open.sort((a, b) => best.get(a)! - best.get(b)!);
    const at = open.shift()!;
    if (done.has(at)) continue;
    done.add(at);
    const moves = best.get(at)!;
    if (wanted(at)) return moves;
    for (const next of board.connectedTo(at)) {
      const cost = moves + 1 + board.barriersBetween(at, next);
      if (cost >= (best.get(next) ?? Infinity)) continue;
      best.set(next, cost);
      open.push(next);
    }
  }
  return undefined;
}
