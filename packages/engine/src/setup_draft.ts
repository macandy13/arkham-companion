import type { Key, KeyColour } from './keys';
import { drawWithoutReplacement, groupBy, withoutKey } from '@arkham/util';
import {
  cardStats,
  resolveAmount,
  resolveValue,
  type CardStats,
  type CardType,
  type EngineContext,
} from './cards';
import { type StartingCard } from './commands';
import {
  instanceId,
  type CardCode,
  type EncounterSetCode,
  type InstanceId,
  type InvestigatorId,
  type MapId,
} from './ids';
import { encounterPilesOfCode } from './encounter_decks';
import {
  layoutOf,
  sameCell,
  type Edge,
  type GridCell,
  type MapPlacement,
  type MapSpec,
} from './map';
import { CommandRejected } from './rejection';
import type { ScenarioDefinition } from './scenario';
import { spawnZone } from './spawn';
import type { ChaosToken, Difficulty, ScenarioCounter, TokenKind } from './state';
import {
  nextToDeck,
  pursuit,
  sameZone,
  scenarioDeck,
  setAside,
  victoryDisplay,
  type Zone,
} from './zone';
import {
  type AddChaosTokensStep,
  type AddMapStep,
  type BarriersByCode,
  type DealBeneathStep,
  type DealInFrontStep,
  type MapCell,
  type MapConnection,
  type MoveInvestigatorsStep,
  type PlacedTokensStep,
  type PlacingStep,
  type ReplaceDeckCardStep,
  type SetupRecord,
  type ShuffleStep,
  type TopOfDeckLocations,
} from './setup_steps';

/** A starting card with the ID setup gave it, so later steps can refer to it. */
export type DraftCard = StartingCard & { id: InstanceId };

/** Cards and maps built so far while compiling the setup steps in order. */
export interface SetupDraft {
  readonly maps: Readonly<Record<MapId, MapSpec>>;
  readonly cards: readonly DraftCard[];
  /** Where each investigator begins, once a step has placed them. */
  readonly investigatorLocations: Readonly<Partial<Record<InvestigatorId, InstanceId>>>;
  /** The vehicle each investigator begins in (`MoveInvestigatorsStep.inVehicle`); none when absent. */
  readonly investigatorVehicles?: Readonly<Partial<Record<InvestigatorId, InstanceId>>>;
  /** Tokens `addChaosTokens` steps add to the bag for the scenario. */
  readonly chaosTokens: readonly ChaosToken[];
  /** Tokens `addChaosTokens` steps add for the rest of the campaign (`lasts: 'campaign'`). */
  readonly campaignChaosTokens: readonly ChaosToken[];
  /** Kinds `removeChaosTokens` steps take out of the bag for the rest of the campaign. */
  readonly campaignChaosTokensRemoved: readonly ChaosToken[];
  /** The story records `record` steps write, in setup order. */
  readonly records: readonly SetupRecord[];
  /** Clues each investigator begins with (`investigatorsStartWith`). */
  readonly investigatorClues: number;
  /** The keys `setAsideKeys` steps set aside, in setup order. */
  readonly keys: readonly Key[];
  /** Those of `keys` set aside face down (`SetAsideKeysStep.faceDown`). */
  readonly faceDownKeys: readonly Key[];
  /** The keys that start on a location (`SetAsideKeysStep.oneOn` face down, `on` face up). */
  readonly keysOn: readonly KeyOnLocationCode[];
  /** Those of `keys` an investigator of the players' choice takes (`SetAsideKeysStep.takenByChoice`). */
  readonly keysTakenByChoice: readonly KeyColour[];
  /** Locations revealed once the game has started (`MoveInvestigatorsStep.revealsInPlay`). */
  readonly revealedInPlay: readonly InstanceId[];
  /** The barriers `placeBarriers` steps place, between locations named by code. */
  readonly barriers: readonly BarriersByCode[];
  /** The counters `startCounter` steps start, in setup order. */
  readonly counters: readonly ScenarioCounter[];
  /** The translation keys of the `byHand` steps taken, in setup order. */
  readonly byHand: readonly string[];
}

/** Read-only inputs every step needs. */
export interface SetupEnv {
  readonly ctx: EngineContext;
  readonly playerCount: number;
  /** The investigators' IDs in player order, the lead investigator first. */
  readonly investigators: readonly InvestigatorId[];
  readonly difficulty: Difficulty;
  /** Copies of each code that steps other than `buildEncounterDeck` put on the table. */
  readonly usedCopies: ReadonlyMap<CardCode, number>;
  /** A random whole number below `bound`, from the setup's stream for `ShuffleStep`s. */
  readonly pick: (bound: number) => number;
}

/**
 * Card types that go into the encounter deck. Agendas, acts, locations and
 * story cards of an encounter set are placed by their own steps or stay out of
 * the game, so the "remainder" the rules shuffle is only enemies and treacheries.
 */
const ENCOUNTER_DECK_TYPES: ReadonlySet<CardType> = new Set<CardType>(['enemy', 'treachery']);

/** A `KeyOnLocation` while setup still names its location by code. */
interface KeyOnLocationCode {
  readonly key: Key;
  readonly on: CardCode;
}

/** The draft after one setup step. */
export function applyStep(draft: SetupDraft, step: PlacingStep, env: SetupEnv): SetupDraft {
  switch (step.kind) {
    case 'addMap':
      return withMap(draft, step);
    case 'setAside':
      return step.codes.reduce(
        (state, code) => withCard(state, code, step.inPursuit ? pursuit : setAside),
        draft,
      );
    case 'victoryDisplay':
      return step.codes.reduce((state, code) => withCard(state, code, victoryDisplay), draft);
    case 'shuffleIntoEncounterDeck':
      return step.codes.reduce(
        (state, code) => withCard(state, code, encounterPilesOfCode(env.ctx, code).deck),
        draft,
      );
    case 'scenarioDeck':
      return step.codes
        .filter(
          (code) => step.skipPlaced !== true || !draft.cards.some((card) => card.code === code),
        )
        .reduce((state, code) => withCard(state, code, scenarioDeck(step.deck)), draft);
    case 'shuffle':
      return withKept(
        withShuffled(draft, step.zone, env.pick, step.bottom),
        step.zone,
        step.keep,
        step.rest,
      );
    case 'replaceDeckCard':
      return withReplacedDeckCard(draft, step);
    case 'attach':
      return withCard(draft, step.code, {
        kind: 'attachedTo',
        hostId: targetId(draft.cards, step.to),
      });
    case 'dealBeneath':
      return dealtBeneath(draft, step, env.pick);
    case 'buildEncounterDeck':
      return encounterDeckCards(step.sets, step.exclude ?? [], env).reduce(
        (state, code) => withCard(state, code, encounterPilesOfCode(env.ctx, code).deck),
        draft,
      );
    case 'placeTokens':
      return withTokens(draft, step, env.playerCount);
    case 'placeBarriers':
      return { ...draft, barriers: [...draft.barriers, ...step.barriers] };
    case 'flood':
      return {
        ...draft,
        cards: draft.cards.map((card) =>
          step.codes.includes(card.code) && card.zone.kind === 'location'
            ? { ...card, flood: step.level }
            : card,
        ),
      };
    case 'spawn':
      return withCard(
        draft,
        step.code,
        spawnZone(
          typeof step.at === 'string'
            ? targetId(draft.cards, step.at)
            : cellTargetId(draft, step.at),
        ),
        true,
        step.tokens && { tokens: step.tokens },
      );
    case 'nextToDeck':
      return withCard(draft, step.code, nextToDeck(step.deck), true);
    case 'moveInvestigators':
      return withVehicles(
        moveInvestigators(
          draft,
          typeof step.to === 'string'
            ? targetId(draft.cards, step.to)
            : cellTargetId(draft, step.to),
          env.investigators,
          step.revealsInPlay === true,
        ),
        step.inVehicle,
        env,
      );
    case 'dealInFront':
      return dealtInFront(draft, step, env);
    case 'investigatorsStartWith':
      return {
        ...draft,
        investigatorClues: draft.investigatorClues + resolveAmount(step.clues, env.playerCount),
      };
    case 'addChaosTokens':
      return step.lasts === 'campaign'
        ? {
            ...draft,
            campaignChaosTokens: [
              ...draft.campaignChaosTokens,
              ...chaosTokensAdded(step, env.difficulty),
            ],
          }
        : {
            ...draft,
            chaosTokens: [...draft.chaosTokens, ...chaosTokensAdded(step, env.difficulty)],
          };
    case 'removeChaosTokens':
      return {
        ...draft,
        campaignChaosTokensRemoved: [...draft.campaignChaosTokensRemoved, ...step.tokens],
      };
    case 'record':
      return step.lasts === 'scenario'
        ? draft
        : { ...draft, records: [...draft.records, { key: step.key, value: step.value }] };
    case 'setAsideKeys': {
      // Face-down keys are shuffled as at the table, so the order they are set aside in, which
      // the scenario page lists them by, says nothing of which colour is which.
      const keys = step.faceDown ? shuffledKeys(step.keys, env.pick) : step.keys;
      const { on } = step;
      return {
        ...draft,
        keys: [...draft.keys, ...keys],
        faceDownKeys: step.faceDown ? [...draft.faceDownKeys, ...keys] : draft.faceDownKeys,
        // The keys are shuffled, so the first is a random one.
        keysOn: [
          ...draft.keysOn,
          ...(step.oneOn !== undefined && keys.length > 0
            ? [{ key: keys[0]!, on: step.oneOn }]
            : []),
          ...(on !== undefined ? keys.map((key) => ({ key, on })) : []),
        ],
        keysTakenByChoice: step.takenByChoice
          ? [...draft.keysTakenByChoice, ...step.keys]
          : draft.keysTakenByChoice,
      };
    }
    case 'startCounter':
      return { ...draft, counters: [...draft.counters, { name: step.name, value: step.value }] };
    case 'removeFromGame':
      return withoutCards(draft, step.codes);
    case 'byHand':
      return { ...draft, byHand: [...draft.byHand, step.textKey] };
  }
}

/** The tokens an `AddChaosTokensStep` adds on `difficulty`. */
export function chaosTokensAdded(
  step: AddChaosTokensStep,
  difficulty: Difficulty,
): readonly ChaosToken[] {
  return isTokenList(step.tokens) ? step.tokens : step.tokens[difficulty];
}

/** Whether an `AddChaosTokensStep` adds the same tokens on every difficulty. */
function isTokenList(tokens: AddChaosTokensStep['tokens']): tokens is readonly ChaosToken[] {
  // Array.isArray doesn't narrow a readonly array out of a union.
  return Array.isArray(tokens);
}

/** The draft with the step's map, its locations and its connections. */
function withMap(draft: SetupDraft, step: AddMapStep): SetupDraft {
  const zone: Zone = { kind: 'location', mapId: step.mapId };
  const withLocations = step.locations.reduce(
    (state, location) => withCard(state, location.code, zone, location.faceUp),
    draft,
  );
  const locations = withLocations.cards.slice(draft.cards.length);
  const drawn = step.fromDeck ? topOfDeck(withLocations, step.fromDeck) : [];
  checkCellsFree(
    [
      ...step.locations.flatMap(({ at }) => (at ? [at] : [])),
      ...drawn.flatMap(({ at }) => (at ? [at] : [])),
    ],
    step.emptySpace ?? [],
  );
  const map: MapSpec = {
    name: step.name,
    visible: step.visible ?? true,
    connections: (step.connections ?? []).map((connection) =>
      edge(locations, draft.cards, connection),
    ),
    // `withCard` appended one card per step location, in step order.
    layout: layoutOf([
      ...locations.map(({ id }, i) => ({ id, at: step.locations[i]?.at })),
      ...drawn,
    ]),
    ...(step.emptySpace && { emptySpace: step.emptySpace }),
  };
  const drawnIds = new Set(drawn.map(({ id }) => id));
  return {
    ...withLocations,
    cards: withLocations.cards.map((card) => (drawnIds.has(card.id) ? { ...card, zone } : card)),
    maps: { ...draft.maps, [step.mapId]: map },
  };
}

/**
 * Rejects empty space laid in a cell a location of the same map takes, as a location and empty
 * space never share a position (a scenario data error).
 */
function checkCellsFree(locationCells: readonly GridCell[], emptySpace: readonly GridCell[]): void {
  const taken = emptySpace.find((cell) => locationCells.some((at) => sameCell(at, cell)));
  if (taken) throw new CommandRejected({ code: 'setupCellTaken', at: taken });
}

/**
 * The top cards of the step's scenario deck, each with the cell it goes to. The deck must hold a
 * card for every cell.
 */
function topOfDeck(draft: SetupDraft, from: TopOfDeckLocations): readonly MapPlacement[] {
  const deck = draft.cards.filter((card) => sameZone(card.zone, scenarioDeck(from.deck)));
  if (deck.length < from.cells.length)
    throw new CommandRejected({
      code: 'setupDeckTooSmall',
      deck: from.deck,
      needed: from.cells.length,
      cards: deck.length,
    });
  return from.cells.map((at, index) => ({ id: deck[index]!.id, at }));
}

/** A card as far as resolving setup codes is concerned: a draft card or a card in the game. */
interface CodedCard {
  readonly id: InstanceId;
  readonly code: CardCode;
}

/**
 * The edge for a connection, each end resolved among the map's own location cards, or among the
 * cards earlier steps placed (`placed`) when the map has none of its code.
 */
function edge(
  locations: readonly CodedCard[],
  placed: readonly CodedCard[],
  connection: MapConnection,
): Edge {
  const end = (code: CardCode): InstanceId =>
    targetId(locations.some((card) => card.code === code) ? locations : placed, code);
  return { from: end(connection.from), to: end(connection.to), oneWay: connection.oneWay ?? false };
}

/** The draft with one new instance of `code` appended in `zone`, carrying `extra`'s tokens or investigator if given. */
function withCard(
  draft: SetupDraft,
  code: CardCode,
  zone: Zone,
  faceUp = false,
  extra?: Pick<StartingCard, 'tokens' | 'inFrontOf'>,
): SetupDraft {
  const id = newId(
    code,
    draft.cards.map((card) => card.code),
  );
  return {
    ...draft,
    cards: [...draft.cards, { id, code, zone, faceUp, ...extra }],
  };
}

/** `keys` in a random order, each place picked from the setup's stream (`SetupEnv.pick`). */
function shuffledKeys(keys: readonly Key[], pick: (bound: number) => number): Key[] {
  const remaining = [...keys];
  return keys.map(() => remaining.splice(pick(remaining.length), 1)[0]!);
}

/** The draft with the cards in `zone` in a random order; every other card keeps its place. */
function withShuffled(
  draft: SetupDraft,
  zone: Zone,
  pick: (bound: number) => number,
  bottom?: number,
): SetupDraft {
  const inZone = draft.cards.filter((card) => sameZone(card.zone, zone));
  // The draft lists a deck from the top, so the bottom cards are the zone's last ones.
  const shuffled = new Set(
    bottom === undefined ? inZone : inZone.slice(Math.max(0, inZone.length - bottom)),
  );
  const remaining = [...shuffled];
  return {
    ...draft,
    cards: draft.cards.map((card) =>
      shuffled.has(card) ? (remaining.splice(pick(remaining.length), 1)[0] ?? card) : card,
    ),
  };
}

/**
 * The draft with only the top `keep` cards left in `zone`, the others out of the game or set
 * aside.
 */
function withKept(
  draft: SetupDraft,
  zone: Zone,
  keep: number | undefined,
  rest: ShuffleStep['rest'],
): SetupDraft {
  if (keep === undefined) return draft;
  let left = keep;
  return {
    ...draft,
    cards: draft.cards.map((card) => {
      if (!sameZone(card.zone, zone)) return card;
      left -= 1;
      return left >= 0 ? card : { ...card, zone: { kind: rest ?? 'outOfGame' } };
    }),
  };
}

/** The draft with every copy of `codes` out of the game; each code needs a copy to remove. */
function withoutCards(draft: SetupDraft, codes: readonly CardCode[]): SetupDraft {
  const missing = codes.find((code) => !draft.cards.some((card) => card.code === code));
  if (missing !== undefined)
    throw new CommandRejected({ code: 'setupTargetNotFound', cardCode: missing });
  return {
    ...draft,
    cards: draft.cards.map((card) =>
      codes.includes(card.code) ? { ...card, zone: { kind: 'outOfGame' } } : card,
    ),
  };
}

/** The draft with the agenda or act `step.code` swapped for `step.with`, in its place. */
function withReplacedDeckCard(draft: SetupDraft, step: ReplaceDeckCardStep): SetupDraft {
  const inDeck = (card: DraftCard) =>
    card.code === step.code && (card.zone.kind === 'agendaDeck' || card.zone.kind === 'actDeck');
  if (!draft.cards.some(inDeck))
    throw new CommandRejected({ code: 'setupTargetNotFound', cardCode: step.code });
  return {
    ...draft,
    cards: draft.cards.map((card) =>
      inDeck(card)
        ? {
            ...card,
            code: step.with,
            id: newId(
              step.with,
              draft.cards.map((other) => other.code),
            ),
          }
        : card,
    ),
  };
}

/** The draft with one of the step's cards face down beneath each of its locations, in a random order. */
function dealtBeneath(
  draft: SetupDraft,
  step: DealBeneathStep,
  pick: (bound: number) => number,
): SetupDraft {
  const locations = isCodeList(step.beneath)
    ? step.beneath.map((code) => targetId(draft.cards, code))
    : locationsInPlayExcept(draft, step.beneath.eachLocationExcept);
  const encounterCards = drawWithoutReplacement(
    // The encounter deck, not a scenario's named second deck (The Wages of Sin's spectral deck).
    draft.cards
      .filter((card) => card.zone.kind === 'encounterDeck' && card.zone.deck === undefined)
      .map((card) => card.id),
    step.fromEncounterDeck ?? 0,
    pick,
  ).drawn;
  const dealt: readonly ({ code: CardCode } | { id: InstanceId })[] = [
    ...step.codes.map((code) => ({ code })),
    ...encounterCards.map((id) => ({ id })),
  ];
  if (dealt.length !== locations.length)
    throw new CommandRejected({
      code: 'setupDealMismatch',
      cards: dealt.length,
      locations: locations.length,
    });
  const { drawn } = drawWithoutReplacement(dealt, dealt.length, pick);
  return locations.reduce((state, hostId, index) => {
    const card = drawn[index];
    const zone: Zone = { kind: 'beneath', hostId };
    // Never undefined after the length check; the type only can't tell.
    if (card === undefined) return state;
    if ('code' in card) return withCard(state, card.code, zone);
    return {
      ...state,
      cards: state.cards.map((other) => (other.id === card.id ? { ...other, zone } : other)),
    };
  }, draft);
}

/** The locations the draft has put into play, in draft order, but those with codes `except`. */
function locationsInPlayExcept(draft: SetupDraft, except: readonly CardCode[]): InstanceId[] {
  return draft.cards
    .filter((card) => card.zone.kind === 'location' && !except.includes(card.code))
    .map((card) => card.id);
}

/** Whether `beneath` names its locations by code rather than as each location but some. */
export function isCodeList(beneath: DealBeneathStep['beneath']): beneath is readonly CardCode[] {
  return Array.isArray(beneath);
}

/**
 * A readable, deterministic instance ID: the code plus a copy number
 * (`L1#1`, `L1#2`), so tests and saved games show which card is meant.
 */
export function newId(code: CardCode, existingCodes: readonly CardCode[]): InstanceId {
  const copy = existingCodes.filter((other) => other === code).length + 1;
  return instanceId(`${code}#${copy}`);
}

/** The ID of the single card with `code` among `cards`. */
export function targetId(cards: readonly CodedCard[], code: CardCode): InstanceId {
  const matches = cards.filter((card) => card.code === code);
  const [match] = matches;
  if (!match) throw new CommandRejected({ code: 'setupTargetNotFound', cardCode: code });
  if (matches.length > 1)
    throw new CommandRejected({ code: 'setupTargetAmbiguous', cardCode: code });
  return match.id;
}

/** The location an earlier `addMap` step drew in `cell`. */
function cellTargetId(draft: SetupDraft, cell: MapCell): InstanceId {
  const layout = draft.maps[cell.mapId]?.layout ?? {};
  const [id] = Object.entries(layout).find(([, at]) => sameCell(at, cell.at)) ?? [];
  if (id === undefined) throw new CommandRejected({ code: 'setupCellEmpty', ...cell });
  return id as InstanceId;
}

/** The draft with the step's tokens added to its target card. */
function withTokens(draft: SetupDraft, step: PlacedTokensStep, playerCount: number): SetupDraft {
  const id = targetId(draft.cards, step.target);
  const amount = resolveAmount(step.amount, playerCount);
  const onTheMap = draft.cards.some((card) => card.id === id && card.zone.kind === 'location');
  if (step.onlyOnTheMap && !onTheMap) return draft;
  return {
    ...draft,
    cards: draft.cards.map((card) =>
      card.id === id ? { ...card, tokens: addTokens(card.tokens, step.token, amount) } : card,
    ),
  };
}

/** Copy of `tokens` with `amount` more of `token`. */
function addTokens(
  tokens: StartingCard['tokens'],
  token: TokenKind,
  amount: number,
): StartingCard['tokens'] {
  return { ...tokens, [token]: (tokens?.[token] ?? 0) + amount };
}

/** The draft with every one of `investigators` at `locationId`. */
function moveInvestigators(
  draft: SetupDraft,
  locationId: InstanceId,
  investigators: readonly InvestigatorId[],
  revealsInPlay: boolean,
): SetupDraft {
  return {
    ...(revealsInPlay
      ? { ...draft, revealedInPlay: [...draft.revealedInPlay, locationId] }
      : revealed(draft, locationId)),
    investigatorLocations: Object.fromEntries(investigators.map((id) => [id, locationId])),
  };
}

/**
 * The draft with each investigator boarding `vehicles`: all the one vehicle, or each the one its
 * seat names (`bySeat`, in player order; a seat past the list boards none). None when the step
 * names no vehicle. Rejects seating more in a vehicle than its `limit`.
 */
function withVehicles(
  draft: SetupDraft,
  vehicles: MoveInvestigatorsStep['inVehicle'],
  env: SetupEnv,
): SetupDraft {
  if (vehicles === undefined) {
    // A later move out of the vehicle's location leaves them in none.
    return withoutKey(draft, 'investigatorVehicles');
  }
  const seats = env.investigators.flatMap((investigator, seat) => {
    const code = typeof vehicles === 'string' ? vehicles : vehicles.bySeat[seat];
    return code === undefined ? [] : [{ investigator, code }];
  });
  for (const { key: code, items: boarding } of groupBy(seats, ({ code }) => code)) {
    const limit = cardStats(env.ctx.cards, code).vehicle?.limit;
    if (limit !== undefined && boarding.length > limit)
      throw new CommandRejected({ code: 'setupVehicleFull', cardCode: code, limit });
  }
  return {
    ...draft,
    investigatorVehicles: Object.fromEntries(
      seats.map(({ investigator, code }) => [investigator, targetId(draft.cards, code)]),
    ),
  };
}

/** The draft with `locationId` revealed, as an investigator entering an unrevealed location reveals it. */
function revealed(draft: SetupDraft, locationId: InstanceId): SetupDraft {
  return {
    ...draft,
    cards: draft.cards.map((card) => (card.id === locationId ? { ...card, faceUp: true } : card)),
  };
}

/**
 * The draft with the step's locations dealt in front of the investigators, one each in player
 * order, and each investigator at one of their own, both picked with the setup's seed.
 */
function dealtInFront(draft: SetupDraft, step: DealInFrontStep, env: SetupEnv): SetupDraft {
  if (step.count > step.codes.length)
    throw new CommandRejected({
      code: 'setupDealInFrontMismatch',
      count: step.count,
      cards: step.codes.length,
    });
  const { drawn } = drawWithoutReplacement(step.codes, step.count, env.pick);
  const zone: Zone = { kind: 'location', mapId: step.mapId };
  const dealt = drawn.reduce((state, code, index) => {
    const inFrontOf = env.investigators[index % env.investigators.length];
    return withCard(state, code, zone, false, inFrontOf && { inFrontOf });
  }, draft);
  return env.investigators.reduce((state, investigator) => {
    const own = state.cards.slice(draft.cards.length).filter((c) => c.inFrontOf === investigator);
    const start = own[env.pick(own.length)];
    if (!start) return state;
    return {
      ...revealed(state, start.id),
      investigatorLocations: { ...state.investigatorLocations, [investigator]: start.id },
    };
  }, dealt);
}

/** The card with the clues a revealed location gets added to its tokens. */
export function withRevealClues(card: DraftCard, env: SetupEnv): DraftCard {
  if (card.zone.kind !== 'location' || !card.faceUp) return card;
  const printed = cardStats(env.ctx.cards, card.code).clues;
  const clues = printed ? resolveValue(printed, env.playerCount) : 0;
  if (clues === 0) return card;
  return { ...card, tokens: addTokens(card.tokens, 'clue', clues) };
}

/** Codes of the encounter deck cards, one entry per copy, in set and db order. */
function encounterDeckCards(
  sets: readonly EncounterSetCode[],
  exclude: readonly CardCode[],
  env: SetupEnv,
): CardCode[] {
  return sets
    .flatMap((set) => encounterSetCards(env.ctx, set))
    .filter((stats) => ENCOUNTER_DECK_TYPES.has(stats.typeCode) && !exclude.includes(stats.code))
    .flatMap((stats) => {
      const copies = Math.max(0, (stats.quantity ?? 1) - (env.usedCopies.get(stats.code) ?? 0));
      return Array.from({ length: copies }, () => stats.code);
    });
}

/** The definitions in an encounter set; rejects an empty (unknown) set. */
function encounterSetCards(ctx: EngineContext, set: EncounterSetCode): readonly CardStats[] {
  const cards = ctx.cards.encounterSet(set);
  if (cards.length === 0)
    throw new CommandRejected({ code: 'unknownEncounterSet', encounterCode: set });
  return cards;
}

/**
 * How many copies of each code the scenario puts on the table outside the
 * encounter deck. Counted over all steps, so the deck excludes a set-aside
 * enemy whether it is set aside before or after the deck is built.
 */
export function usedCopies(
  def: ScenarioDefinition,
  steps: readonly PlacingStep[],
): Map<CardCode, number> {
  const codes = [
    ...def.agendaDeck,
    ...def.actDeck,
    ...(def.furtherAgendaDecks ?? []).flat(),
    ...(def.furtherActDecks ?? []).flat(),
    ...steps.flatMap(stepCodes),
  ];
  const counts = new Map<CardCode, number>();
  for (const code of codes) counts.set(code, (counts.get(code) ?? 0) + 1);
  return counts;
}

/** Codes of the cards a step creates (other than encounter deck cards). */
function stepCodes(step: PlacingStep): readonly CardCode[] {
  switch (step.kind) {
    case 'addMap':
      return step.locations.map((location) => location.code);
    case 'spawn':
    case 'nextToDeck':
      return [step.code];
    case 'setAside':
    case 'victoryDisplay':
    case 'shuffleIntoEncounterDeck':
    case 'scenarioDeck':
    case 'dealBeneath':
    case 'dealInFront':
      return step.codes;
    case 'replaceDeckCard':
      return [step.with];
    case 'attach':
      return [step.code];
    default:
      return [];
  }
}
