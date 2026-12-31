import { unique } from '@arkham/util';
import { objectiveLocations } from './abilities';
import { allEncounterPiles, type EncounterPiles } from './encounter_decks';
import { findInvestigator } from './investigators';
import { neighbours } from './board';
import { resolveValue, type EngineContext } from './cards';
import { describeDecision } from './describe_decision';
import { agendaThreshold, doomInPlay } from './doom';
import type { InstanceId, InvestigatorId, MapId } from './ids';
import { printableCardName, cardsIn, cardsInZone, currentCard, scenarioDecksOf } from './lookup';
import { mapLocations } from './map';
import { PHASE_STEP_TITLES } from './phases';
import type { CardInstance, Decision, GameState, Investigator, PhaseStep } from './state';
import { resolvingZone, scenarioDeck, setAside, victoryDisplay, type Zone } from './zone';
import { heldTokens } from './tokens';

/**
 * The board as plain text, for debugging and test failure messages: round and
 * phase, the outstanding phase steps, the turn in progress and the turns
 * taken, current agenda and act, every map with its locations (clues,
 * investigators, enemies, connections), every investigator, the encounter
 * piles and a card whose revelation is being resolved, set-aside cards, victory display and
 * pending decisions, each skill test with its suggested values. Cards are
 * named by their `CardDb` name; instance IDs appear only in brackets where
 * copies need telling apart (locations, enemies, and pending decisions that
 * would otherwise read the same). The order is fixed (map,
 * zone and seat order), so the output is stable enough for inline snapshots.
 * Pure: it returns the text and never prints it.
 */
export function formatBoard(ctx: EngineContext, state: GameState): string {
  return [
    `Round ${state.meta.round}, ${state.meta.phase} phase`,
    ...stepLines(state),
    ...turnLines(state),
    agendaLine(ctx, state),
    actLine(ctx, state),
    ...(state.act.current === undefined ? [] : beneathLines(ctx, state, state.act.current, '  ')),
    ...Object.keys(state.board.maps).flatMap((id) => mapLines(ctx, state, id as MapId)),
    'Investigators:',
    ...state.investigators.map((investigator) => investigatorLine(ctx, state, investigator)),
    ...allEncounterPiles(ctx).map((piles) => encounterLine(ctx, state, piles)),
    ...resolvingLines(ctx, state),
    ...scenarioDeckLines(ctx, state),
    `Set aside: ${countIn(state, setAside)} cards`,
    `Victory display: ${listOrNone(namesIn(ctx, state, victoryDisplay))}`,
    ...decisionLines(ctx, state),
  ].join('\n');
}

/** The phase steps still to run, by name; nothing when none are left. */
function stepLines(state: GameState): string[] {
  const { steps } = state.meta;
  if (steps.length === 0) return [];
  return [`Steps left: ${steps.map((step) => stepLabel(state, step)).join(', ')}`];
}

function stepLabel(state: GameState, step: PhaseStep): string {
  if (step.id === 'drawEncounterCard')
    return `drawEncounterCard (${investigatorName(state, step.investigatorId)})`;
  if (step.id === 'enemiesAttack' && step.attacks)
    return `enemiesAttack (${step.attacks.length} attacks to resolve)`;
  return `${step.id} (${PHASE_STEP_TITLES[step.id]})`;
}

/** The turn in progress and the turns already taken this round, if any. */
function turnLines(state: GameState): string[] {
  const { turn, turnsTaken } = state.meta;
  return [
    ...(turn ? [`Turn: ${investigatorName(state, turn.investigatorId)}`] : []),
    ...(turnsTaken.length > 0
      ? [`Turns taken: ${turnsTaken.map((id) => investigatorName(state, id)).join(', ')}`]
      : []),
  ];
}

function agendaLine(ctx: EngineContext, state: GameState): string {
  const agenda = currentCard(state, 'agenda');
  if (!agenda) return 'Agenda: none';
  const threshold = agendaThreshold(ctx, state, agenda);
  const of = threshold === undefined ? '' : `/${threshold}`;
  return `Agenda: ${printableCardName(ctx, state, agenda.id)} – doom ${doomInPlay(state)}${of}`;
}

function actLine(ctx: EngineContext, state: GameState): string {
  const act = currentCard(state, 'act');
  if (!act) return 'Act: none';
  const stats = ctx.cards.get(act.code);
  const advance = stats?.advance;
  const atRoundEnd = advance?.kind === 'spendCluesAtRoundEnd' ? advance : undefined;
  const clues = advance?.kind === 'cluesOnSelf' ? undefined : advance?.clues;
  // Storage's Day and Night cards share a name, so the line names it once.
  const places = unique(
    objectiveLocations(atRoundEnd?.location).flatMap((code) =>
      code === undefined ? [] : [ctx.cards.get(code)?.name ?? code],
    ),
  );
  const withoutTrait = atRoundEnd?.locationWith?.withoutTrait;
  const heldAt =
    atRoundEnd?.locationWith !== undefined
      ? withoutTrait === undefined
        ? ' at the locations its objective names'
        : ` at non-${withoutTrait} locations`
      : places.length === 0
        ? ''
        : ` at ${places.join(' or ')}`;
  // "clues at Hall" reads as clues on the Hall; the act counts the clues investigators there hold.
  const where = atRoundEnd ? ` held by investigators${heldAt} when the round ends` : '';
  const requirement =
    clues === undefined
      ? 'no clue requirement'
      : `needs ${resolveValue(clues, state.meta.playerCount)} clues${where}`;
  return `Act: ${printableCardName(ctx, state, act.id)} – ${requirement}`;
}

/**
 * The cards beneath `hostId`, if any: the face-up ones by name, the facedown ones only counted,
 * as the players may not look at them.
 */
function beneathLines(
  ctx: EngineContext,
  state: GameState,
  hostId: InstanceId,
  indent: string,
): string[] {
  const beneath = cardsIn(state, { kind: 'beneath', hostId });
  if (beneath.length === 0) return [];
  const facedown = beneath.filter((card) => !card.faceUp).length;
  const shown = [
    ...beneath.filter((card) => card.faceUp).map((card) => printableCardName(ctx, state, card.id)),
    ...(facedown > 0 ? [`${facedown} facedown`] : []),
  ];
  return [`${indent}beneath: ${shown.join(', ')}`];
}

function mapLines(ctx: EngineContext, state: GameState, id: MapId): string[] {
  const map = state.board.maps[id];
  if (!map) return [];
  const hidden = map.visible ? '' : ' (hidden)';
  const locations = mapLocations(state, id).flatMap((locationId) =>
    locationLines(ctx, state, locationId),
  );
  return [`Map ${map.name}${hidden}:`, ...(locations.length > 0 ? locations : ['  no locations'])];
}

function locationLines(ctx: EngineContext, state: GameState, locationId: InstanceId): string[] {
  const location = state.cards[locationId];
  if (!location) return [];
  const revealed = location.faceUp ? `revealed, ${location.tokens.clue ?? 0} clues` : 'unrevealed';
  const present = state.investigators.filter(
    (investigator) => investigator.locationId === locationId,
  );
  const enemies = [
    ...cardsIn(state, { kind: 'atLocation', locationId }),
    ...present.flatMap((investigator) =>
      cardsIn(state, { kind: 'engaged', investigatorId: investigator.id }),
    ),
  ];
  const attached = cardsIn(state, { kind: 'attachedTo', hostId: locationId });
  return [
    `  ${labelOf(ctx, state, location)} – ${revealed}`,
    ...(present.length > 0 ? [`    investigators: ${present.map((i) => i.name).join(', ')}`] : []),
    ...enemies.map((card) => `    ${cardAtLocationLine(ctx, state, card)}`),
    ...(attached.length > 0
      ? [
          `    attached: ${attached.map((card) => printableCardName(ctx, state, card.id)).join(', ')}`,
        ]
      : []),
    ...beneathLines(ctx, state, locationId, '    '),
    `    connects to: ${listOrNone(neighbours(ctx, state, locationId).map((id) => printableCardName(ctx, state, id)))}`,
  ];
}

/**
 * An enemy (or other card) at a location, with what the players track on it. Only an enemy is
 * engaged or unengaged: a story asset at a location (Lita Chantler in the Parlor) is neither.
 */
function cardAtLocationLine(ctx: EngineContext, state: GameState, card: CardInstance): string {
  const zone = card.zone;
  const enemy = ctx.cards.get(card.code)?.typeCode === 'enemy';
  const details = [
    ...(card.tokens.damage ? [`${card.tokens.damage} damage`] : []),
    ...(card.tokens.doom ? [`${card.tokens.doom} doom`] : []),
    ...(card.exhausted ? ['exhausted'] : []),
    ...(zone.kind === 'engaged'
      ? [`engaged with ${investigatorName(state, zone.investigatorId)}`]
      : enemy
        ? ['unengaged']
        : []),
  ];
  return details.length === 0
    ? labelOf(ctx, state, card)
    : `${labelOf(ctx, state, card)} – ${details.join(', ')}`;
}

function investigatorLine(
  ctx: EngineContext,
  state: GameState,
  investigator: Investigator,
): string {
  const where =
    investigator.locationId === undefined
      ? 'nowhere'
      : printableCardName(ctx, state, investigator.locationId);
  const status = investigator.status === 'active' ? '' : ` (${investigator.status})`;
  const threatArea = namesIn(ctx, state, { kind: 'threatArea', investigatorId: investigator.id });
  return (
    `  ${investigator.name}${status} – ${where}; ` +
    `damage ${heldTokens(investigator, 'damage')}/${investigator.health}, ` +
    `horror ${heldTokens(investigator, 'horror')}/${investigator.sanity}, ` +
    `${heldTokens(investigator, 'clue')} clues, ${heldTokens(investigator, 'resource')} resources, ` +
    `actions left ${investigator.actionsRemaining}; ` +
    `threat area: ${listOrNone(threatArea)}`
  );
}

/** One encounter deck's count and its discard ("spectral encounter deck: 12 cards; …"). */
function encounterLine(ctx: EngineContext, state: GameState, piles: EncounterPiles): string {
  const [top] = namesIn(ctx, state, piles.discard);
  const discardTop = top === undefined ? '' : `, top: ${top}`;
  const name =
    piles.deck.deck === undefined ? 'Encounter deck' : `${piles.deck.deck} encounter deck`;
  return (
    `${name}: ${countIn(state, piles.deck)} cards; ` +
    `discard: ${countIn(state, piles.discard)} cards${discardTop}`
  );
}

/** The encounter cards whose revelation is still being resolved, if any. */
function resolvingLines(ctx: EngineContext, state: GameState): string[] {
  const resolving = namesIn(ctx, state, resolvingZone);
  return resolving.length > 0 ? [`Resolving: ${resolving.join(', ')}`] : [];
}

function decisionLines(ctx: EngineContext, state: GameState): string[] {
  if (state.pending.length === 0) return ['Pending decisions: none'];
  const described = state.pending.map((decision) => ({
    decision,
    text: describeDecision(ctx, state, decision),
  }));
  return [
    'Pending decisions:',
    ...described.flatMap(({ decision, text }) => {
      const repeated = described.filter((other) => other.text === text).length > 1;
      return [`  ${repeated ? subjectTag(decision) : ''}${text}`, ...suggestionLines(decision)];
    }),
  ];
}

/**
 * The instance id of a decision's subject card in brackets, which tells two
 * decisions apart that read the same, e.g. the attacks of opportunity of two
 * copies of one enemy.
 */
function subjectTag({ subject }: Decision): string {
  return subject === undefined ? '' : `[${subject}] `;
}

/**
 * The suggested values of a skill test, on a line of their own so the
 * decision line (`describeDecision`) reads the same with or without them.
 */
function suggestionLines({ suggestion }: Decision): string[] {
  if (!suggestion) return [];
  return [
    `    suggested: skill ${suggestion.skill} vs difficulty ${suggestion.difficulty} (${suggestion.outcome})`,
  ];
}

function labelOf(ctx: EngineContext, state: GameState, card: CardInstance): string {
  return `${printableCardName(ctx, state, card.id)} [${card.id}]`;
}

function investigatorName(state: GameState, id: InvestigatorId): string {
  return findInvestigator(state, id)?.name ?? id;
}

function namesIn(ctx: EngineContext, state: GameState, zone: Zone): string[] {
  return cardsIn(state, zone).map((card) => printableCardName(ctx, state, card.id));
}

/**
 * One line per scenario deck (`scenarioDecksOf`) by its name ("cultist deck: 5 cards"); not their
 * order, which is hidden.
 */
function scenarioDeckLines(ctx: EngineContext, state: GameState): string[] {
  return scenarioDecksOf(ctx, state).map(
    (deck) => `${deck} deck: ${countIn(state, scenarioDeck(deck))} cards`,
  );
}

function countIn(state: GameState, zone: Zone): number {
  return cardsInZone(state, zone).length;
}

function listOrNone(names: readonly string[]): string {
  return names.length > 0 ? names.join(', ') : 'none';
}
