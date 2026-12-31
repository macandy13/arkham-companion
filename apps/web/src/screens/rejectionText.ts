import type { TFunction } from 'i18next';
import {
  CommandRejected,
  type BoardView,
  type InstanceId,
  type InvestigatorId,
  type Rejection,
} from '@arkham/engine';

/**
 * The fields of a `Rejection` that name a card in play, and the word its text calls it by
 * (`rejections.notConnected`: "{{to}} is not connected to {{from}}").
 */
const CARD_FIELDS = {
  cardId: 'card',
  locationId: 'location',
  enemyId: 'enemy',
  hostId: 'host',
  vehicleId: 'vehicle',
  from: 'from',
  to: 'to',
} as const;

/** The fields of a `Rejection` that name an investigator, and the word its text calls them by. */
const INVESTIGATOR_FIELDS = {
  investigatorId: 'investigator',
  answeredBy: 'answeredBy',
  activeInvestigatorId: 'active',
} as const;

/**
 * Says why the engine refused a step, in the players' words, with the cards and investigators it
 * names (`RefusalPage`). A refusal a step's own effect caused (`triggeredCommandRejected`) says
 * that effect's reason. A refusal by a card's "cannot" (`restricted`, `restrictedFor`) says what
 * is forbidden and, where the engine names it, which card forbids it ("Entombed: Leo Anderson
 * cannot move."). A code with no text of its own means the screen offered something the engine
 * then refused: it still says the engine's reason, with names for ids, for a bug report, so no
 * refusal ever goes without one.
 */
export function rejectionText(
  t: TFunction,
  language: string,
  board: BoardView,
  refused: Rejection,
): string {
  const rejection = innermost(refused);
  const names = namesOf(board, language, rejection);
  const params = { ...rejection, ...names.params, ...amountsOf(t, rejection) };
  const count = rejection.code === 'turnsNotTaken' ? rejection.investigatorIds.length : undefined;
  switch (rejection.code) {
    case 'restricted':
    case 'restrictedFor': {
      const rule =
        rejection.code === 'restricted'
          ? t(`rejections.restricted.${rejection.cannot}`, params)
          : t(`rejections.restrictedFor.${rejection.cannot}`, params);
      // A location that forbids entering itself (the Parlor) is already named by its rule.
      return rejection.cardId === undefined ||
        (rejection.code === 'restricted' && rejection.cardId === rejection.locationId)
        ? rule
        : t('rejections.forbiddenBy', { card: names.params.card, rule });
    }
    default:
      return t(`rejections.${rejection.code}`, {
        ...params,
        ...(count !== undefined && { count }),
        defaultValue: t('rejections.unexpected', {
          reason: names.replace(new CommandRejected(rejection).message),
        }),
      });
  }
}

/** The refusal behind the effects that passed it on (`triggeredCommandRejected`). */
function innermost(rejection: Rejection): Rejection {
  return rejection.code === 'triggeredCommandRejected' ? innermost(rejection.reason) : rejection;
}

/**
 * The names of the cards and investigators `rejection` refers to, as text parameters, and a way to
 * put them in place of their ids in the engine's own wording of it.
 */
function namesOf(board: BoardView, language: string, rejection: Rejection) {
  const named = new Map<string, string>();
  const params: Record<string, string> = {};
  for (const [field, word] of Object.entries(CARD_FIELDS)) {
    const id = (rejection as Partial<Record<string, unknown>>)[field];
    if (typeof id !== 'string') continue;
    const name = cardName(board, id as InstanceId);
    named.set(id, name);
    params[word] = name;
  }
  for (const [field, word] of Object.entries(INVESTIGATOR_FIELDS)) {
    const id = (rejection as Partial<Record<string, unknown>>)[field];
    if (typeof id !== 'string') continue;
    const name = investigatorName(board, id as InvestigatorId);
    named.set(id, name);
    params[word] = name;
  }
  if (rejection.code === 'turnsNotTaken')
    params.investigators = new Intl.ListFormat(language, { type: 'conjunction' }).format(
      rejection.investigatorIds.map((id) => investigatorName(board, id)),
    );
  return {
    params,
    replace: (text: string) =>
      [...named].reduce((replaced, [id, name]) => replaced.replaceAll(id, name), text),
  };
}

/** The counts and words a refusal's numbers and kinds read as ("2 clues", "the act"). */
function amountsOf(t: TFunction, rejection: Rejection): Record<string, string> {
  switch (rejection.code) {
    case 'tooFewTokens':
      return { holding: t(`terms.${rejection.token}Count`, { count: rejection.held }) };
    case 'negativeTokens':
      return { holding: t(`terms.${rejection.token}Count`, { count: rejection.current }) };
    case 'notEnoughClues':
      return { availableClues: t('terms.clueCount', { count: rejection.available }) };
    case 'wrongClueTotal':
      return {
        requiredClues: t('terms.clueCount', { count: rejection.required }),
        spentClues: t('terms.clueCount', { count: rejection.spent }),
      };
    case 'enterCostUnpaid':
      return { requiredClues: t('terms.clueCount', { count: rejection.required }) };
    case 'wrongPhase':
      return {
        expected: t(`games.phases.${rejection.expected}`),
        actual: t(`games.phases.${rejection.actual}`),
      };
    case 'resolutionRequired':
    case 'noCurrentCard':
      return { deck: t(`terms.${rejection.deck}`) };
    default:
      return {};
  }
}

/** The name the table shows for card `id`, or the id itself for a card the board does not hold. */
function cardName(board: BoardView, id: InstanceId): string {
  try {
    return board.cardFace(id).name;
  } catch (error) {
    console.warn(`A refusal names card ${id}, which the board does not hold`, error);
    return id;
  }
}

/** The name of investigator `id`, or the id itself for one who is not seated. */
function investigatorName(board: BoardView, id: InvestigatorId): string {
  const investigator = board.investigators.find((seated) => seated.id === id);
  if (investigator === undefined)
    console.warn(`A refusal names investigator ${id}, who is not seated`);
  return investigator?.name ?? id;
}
