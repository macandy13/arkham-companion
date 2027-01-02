import type { ChoiceView } from './board_view';
import type { BarriersChanged, KeyMoved } from './events';
import { barriersChangedEvents } from './barriers';
import { setAsideKey, type KeyColour } from './keys';
import { cardStats, type EngineContext } from './cards';
import type { StartScenario, StartingCard, StartingInvestigator } from './commands';
import { allEncounterPiles } from './encounter_decks';
import { readyEnemyEngagements } from './engagement';
import type {
  CampaignStoryRecorded,
  ChaosBagChanged,
  DecisionRequested,
  DeckShuffled,
  Event,
  ScenarioCounterChanged,
  ScenarioStarted,
} from './events';
import { sameStoryValue } from './campaign/campaign_log';
import { validateConnections, validateLayout } from './board';
import { decisionId, instanceId, type InstanceId, type MapId, optionId, targetOption } from './ids';
import { requireCard } from './lookup';
import { createMap, type GameMap, type MapSpec } from './map';
import { validateZone, type ZoneRefs } from './placement';
import { apply, replay } from './reducer';
import { CommandRejected } from './rejection';
import { shuffle } from './rng';
import type { CardInstance, Decision, GameState, TokenKind } from './state';
import { BASE_ACTIONS_PER_TURN } from './turns';
import { zoneKey } from './zone';

/**
 * `StartScenario`: validates the compiled setup (card codes, zones,
 * connections, starting locations) and returns `ScenarioStarted`, the
 * encounter deck's shuffle, the setup's chaos tokens and story records for the campaign
 * (`campaignChaosTokens`, `records`), the engagements of enemies that start at an
 * investigator's location and a decision per setup instruction the players carry out themselves
 * (`setupByHandDecision`).
 */
export function handleStartScenario(
  ctx: EngineContext,
  state: GameState,
  cmd: StartScenario,
): Event[] {
  if (!Number.isInteger(cmd.seed))
    throw new CommandRejected({ code: 'invalidSeed', seed: cmd.seed });
  // Catch typos in scenario data at setup instead of when a rule first needs the card.
  for (const card of cmd.cards) cardStats(ctx.cards, card.code);
  const investigatorIds = uniqueInvestigatorIds(cmd.investigators);
  const maps = startingMaps(cmd.maps ?? {});
  const cards = startingInstances(cmd.cards);
  const byId = cardsById(cards);
  const refs: ZoneRefs = {
    cards: byId,
    investigators: investigatorIds,
    maps: new Set(Object.keys(maps)),
  };
  for (const card of cards) validateZone(refs, card.id, card.zone);
  for (const card of cards) validateInFrontOf(investigatorIds, card);
  validateConnections(ctx, byId, maps);
  for (const [mapId, map] of Object.entries(maps) as [MapId, GameMap][])
    validateLayout(mapId, map, locationsOn(cards, mapId));
  for (const inv of cmd.investigators) {
    if (inv.locationId !== undefined) validateLocation(byId, inv.locationId);
  }

  const started: ScenarioStarted = {
    type: 'ScenarioStarted',
    scenarioId: cmd.scenarioId,
    difficulty: cmd.difficulty,
    seed: cmd.seed,
    investigators: cmd.investigators.map((inv) => ({
      ...inv,
      actionsRemaining: BASE_ACTIONS_PER_TURN,
    })),
    maps,
    cards,
    chaosBag: cmd.chaosBag ?? [],
    ...(cmd.campaign ? { campaign: cmd.campaign } : {}),
    ...(cmd.atTable && { atTable: true }),
    ...(cmd.withoutSupplies && { withoutSupplies: true }),
  };
  const shuffled =
    (cmd.shuffleEncounterDeck ?? true)
      ? [started, ...encounterDeckShuffles(ctx, apply(state, started))]
      : [started];
  // A standalone game's bag already stands for the campaign so far, so it takes none of them.
  // Removals read the campaign's bag: a token the setup adds for this scenario alone was never in it.
  const campaign = cmd.campaign;
  const removedKinds = new Set(cmd.campaignChaosTokensRemoved ?? []);
  const removed = campaign
    ? campaign.chaosBag
        .filter((token) => removedKinds.has(token))
        .map((token): ChaosBagChanged => ({
          type: 'ChaosBagChanged',
          token,
          change: 'remove',
          lasts: 'campaign',
        }))
    : [];
  const tokens = campaign
    ? (cmd.campaignChaosTokens ?? []).map((token): ChaosBagChanged => ({
        type: 'ChaosBagChanged',
        token,
        change: 'add',
        lasts: 'campaign',
      }))
    : [];
  const records = campaign
    ? (cmd.records ?? [])
        .filter(({ key, value }) => !sameStoryValue(campaign.story[key], value))
        .map(({ key, value }): CampaignStoryRecorded => ({
          type: 'CampaignStoryRecorded',
          key,
          value,
        }))
    : [];
  const keys = (cmd.keys ?? []).map((key): KeyMoved => ({
    type: 'KeyMoved',
    key,
    to: setAsideKey,
    ...(cmd.faceDownKeys?.includes(key) && { faceDown: true }),
  }));
  const placedKeys = (cmd.keysOn ?? []).map(({ key, on }): KeyMoved => ({
    type: 'KeyMoved',
    key,
    to: { kind: 'card', cardId: on },
    ...(cmd.faceDownKeys?.includes(key) && { faceDown: true }),
  }));
  const opened = replay(shuffled, state);
  const barriers = (cmd.barriers ?? []).reduce<BarriersChanged[]>(
    (placed, { between, count }) => [
      ...placed,
      ...barriersChangedEvents(ctx, replay(placed, opened), {
        type: 'ChangeBarriers',
        between,
        delta: count,
      }),
    ],
    [],
  );
  const counters = (cmd.counters ?? []).map(({ name, value }): ScenarioCounterChanged => ({
    type: 'ScenarioCounterChanged',
    name,
    to: value,
  }));
  const keyTakers = (cmd.keysTakenByChoice ?? []).map((key): DecisionRequested => ({
    type: 'DecisionRequested',
    decision: keyTakerDecision(key, cmd.investigators),
  }));
  const byHand = (cmd.byHand ?? []).map((textKey): DecisionRequested => ({
    type: 'DecisionRequested',
    decision: setupByHandDecision(textKey),
  }));
  return [
    ...shuffled,
    ...removed,
    ...tokens,
    ...records,
    ...keys,
    ...placedKeys,
    ...barriers,
    ...counters,
    ...readyEnemyEngagements(ctx, replay(shuffled, state)),
    ...keyTakers,
    ...byHand,
  ];
}

/** The label of the one option of a setup step the players carry out by hand: they did it. */
const SETUP_BY_HAND_DONE = 'decision.setupByHandDone';

/**
 * Whether the decision `choice` shows is a setup step the players carry out at the table
 * (`setupByHandDecision`): a question about no card whose one option says they did it, which the
 * play screen shows as a job at the table.
 */
export function isSetupByHandStep(choice: Pick<ChoiceView, 'options' | 'labels'>): boolean {
  const [done] = choice.options;
  return (
    choice.options.length === 1 &&
    done !== undefined &&
    choice.labels?.[done] === SETUP_BY_HAND_DONE
  );
}

/**
 * The players' setup instruction `textKey` (`ByHandStep`) as a question they answer once they
 * have carried it out ("Done at the table"), as the game can't do it for them: shown as the game
 * starts, it reminds them while the opening hands are still in front of them. The answer changes
 * nothing in the game.
 */
function setupByHandDecision(textKey: string): Decision {
  return {
    id: decisionId(`setupByHand:${textKey}`),
    kind: 'confirm',
    prompt: textKey,
    decider: { kind: 'group' },
    options: [{ id: optionId('done'), label: SETUP_BY_HAND_DONE, commands: [] }],
  };
}

/**
 * "Choose an investigator to take control of the blue key" (Into the Maelstrom's setup,
 * `SetAsideKeysStep.takenByChoice`): the group picks who takes `key`, set aside face up until then.
 * Taking control of a key is the investigator's, so the answer is a `MoveKey` to them.
 */
function keyTakerDecision(
  key: KeyColour,
  investigators: readonly StartingInvestigator[],
): Decision {
  return {
    id: decisionId(`setupKeyTaker:${key}`),
    kind: 'chooseInvestigator',
    prompt: `keys.takeAtSetup.${key}`,
    decider: { kind: 'group' },
    options: investigators.map((investigator) => ({
      id: targetOption(investigator.id),
      label: investigator.name,
      target: investigator.id,
      commands: [
        { type: 'MoveKey', key, to: { kind: 'investigator', investigatorId: investigator.id } },
      ],
    })),
  };
}

/**
 * Rejects a card that starts in front of someone who doesn't play, or in front of an investigator
 * without being a location on a map, where nothing could reach it.
 */
function validateInFrontOf(investigators: ReadonlySet<string>, card: CardInstance): void {
  if (card.inFrontOf === undefined) return;
  if (!investigators.has(card.inFrontOf))
    throw new CommandRejected({ code: 'unknownInvestigator', investigatorId: card.inFrontOf });
  if (card.zone.kind !== 'location')
    throw new CommandRejected({ code: 'notALocation', cardId: card.id });
}

/** The investigators' IDs; rejects a duplicate. */
function uniqueInvestigatorIds(investigators: readonly StartingInvestigator[]): Set<string> {
  const ids = new Set<string>();
  for (const inv of investigators) {
    if (ids.has(inv.id))
      throw new CommandRejected({ code: 'duplicateInvestigator', investigatorId: inv.id });
    ids.add(inv.id);
  }
  return ids;
}

/** Card instances for the starting cards; rejects invalid token counts. */
function startingInstances(starting: readonly StartingCard[]): CardInstance[] {
  return starting.map((c, i) => {
    const id = c.id ?? instanceId(`c${i}`);
    const tokens = c.tokens ?? {};
    for (const [token, amount] of Object.entries(tokens) as [TokenKind, number][]) {
      if (!Number.isInteger(amount) || amount < 0)
        throw new CommandRejected({ code: 'invalidStartingTokens', cardId: id, token, amount });
    }
    return {
      id,
      code: c.code,
      zone: c.zone,
      faceUp: c.faceUp ?? false,
      exhausted: false,
      tokens,
      flags: {},
      ...(c.owner === undefined ? {} : { owner: c.owner }),
      ...(c.inFrontOf === undefined ? {} : { inFrontOf: c.inFrontOf }),
      ...(c.flood === undefined ? {} : { flood: c.flood }),
    };
  });
}

/** Indexes cards by ID; rejects a duplicate ID. */
function cardsById(cards: readonly CardInstance[]): Record<InstanceId, CardInstance> {
  const byId: Record<InstanceId, CardInstance> = {};
  for (const card of cards) {
    if (byId[card.id]) throw new CommandRejected({ code: 'duplicateCard', cardId: card.id });
    byId[card.id] = card;
  }
  return byId;
}

/** The game maps for the command's map specs. */
function startingMaps(specs: Readonly<Record<MapId, MapSpec>>): Record<MapId, GameMap> {
  const maps: Record<MapId, GameMap> = {};
  for (const [id, spec] of Object.entries(specs) as [MapId, MapSpec][]) maps[id] = createMap(spec);
  return maps;
}

/** Rejects `cardId` unless it is a known card on a map. */
function validateLocation(cards: Record<InstanceId, CardInstance>, cardId: InstanceId): void {
  const card = requireCard(cards, cardId);
  if (card.zone.kind !== 'location') throw new CommandRejected({ code: 'notALocation', cardId });
}

/**
 * A `DeckShuffled` for each encounter deck of the scenario (`allEncounterPiles`), leaving out one
 * with nothing to shuffle; each draws from the random state the one before left.
 */
function encounterDeckShuffles(ctx: EngineContext, state: GameState): DeckShuffled[] {
  return allEncounterPiles(ctx).reduce<DeckShuffled[]>((shuffles, { deck: zone }) => {
    const deck = state.order[zoneKey(zone)] ?? [];
    if (deck.length < 2) return shuffles;
    const rng = shuffles.at(-1)?.rngState ?? state.meta.rngState;
    const [order, rngState] = shuffle(deck, rng);
    return [...shuffles, { type: 'DeckShuffled', zone, order, rngState }];
  }, []);
}

/** The starting cards placed on map `mapId`, the locations its layout may give cells to. */
function locationsOn(cards: readonly CardInstance[], mapId: MapId): ReadonlySet<InstanceId> {
  return new Set(
    cards
      .filter((card) => card.zone.kind === 'location' && card.zone.mapId === mapId)
      .map((card) => card.id),
  );
}
