import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { AssetWounds, BoardView, InstanceId, InvestigatorId } from '@arkham/engine';
import { sum } from '@arkham/util';
import { CardDialog } from '../screens/CardDialog';
import { GameToken } from '../tokens/GameToken';
import { alliesOf, type Ally } from './AllyRows';
import './place_wounds.css';

/**
 * Where the players placed the damage and horror an investigator takes: what stays on the
 * investigator, and what each of their assets takes (`ResolveDecision.assets`,
 * `TakeDamageAndHorror.assets`). Together they always come to what was dealt.
 */
export interface WoundPlacement {
  damage: number;
  horror: number;
  /** Only the assets that take any, so an answer without allies carries none. */
  assets: readonly AssetWounds[];
}

/** One of the two kinds of wounds the dialog places. */
type WoundKind = 'damage' | 'horror';

/** What the players gave each asset so far, by card. */
type Given = ReadonlyMap<InstanceId, Readonly<Record<WoundKind, number>>>;

/**
 * The players place the damage and horror `investigator` takes on them and their allies (RR
 * "Dealing Damage/Horror": the investigator assigns it among themselves and their assets with
 * health or sanity), on the card shell (`CardDialog`) beside the card that deals it:
 * - the dealt damage and horror as the kicker, "Place the damage and horror" as the title;
 * - the investigator's row: their name and what stays on them, everything at first;
 * - a row per ally (`alliesOf`): its name over its health and sanity left, and a − / + per kind it
 *   can take. A + moves one wound from the investigator to the ally, a − moves it back, so the
 *   wounds always add up to what was dealt and Done never waits; an ally takes no more than its
 *   health or sanity left, since the rules forbid assigning more than would defeat it;
 * - Done, its one primary, answers with the placement (`WoundPlacement`).
 * Escape and its × go back to the question, placing nothing. It is opened only for an
 * investigator with allies (`placesWounds`); without one there is nothing to place.
 */
export function PlaceWoundsDialog({
  board,
  investigator,
  damage,
  horror,
  card,
  onPlaced,
  onClose,
}: {
  board: BoardView;
  /** Who takes the wounds and whose allies may take part of them. */
  investigator: InvestigatorId;
  /** The damage dealt, after the players' prevention in the question. */
  damage: number;
  /** The horror dealt, after the players' prevention in the question. */
  horror: number;
  /** The card that deals them, beside the page: the attacking enemy or the treachery. */
  card?: InstanceId | undefined;
  onPlaced: (placement: WoundPlacement) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const taker = board.investigator(investigator);
  const allies = alliesOf(board, investigator);
  const [given, setGiven] = useState<Given>(new Map());
  const givenTo = (ally: InstanceId, kind: WoundKind) => given.get(ally)?.[kind] ?? 0;
  const kept = (kind: WoundKind, dealt: number) =>
    dealt - sum(allies.map(({ id }) => givenTo(id, kind)));
  const keeps = { damage: kept('damage', damage), horror: kept('horror', horror) };
  const give = (ally: InstanceId, kind: WoundKind, to: number) =>
    setGiven(
      new Map(given).set(ally, {
        damage: givenTo(ally, 'damage'),
        horror: givenTo(ally, 'horror'),
        [kind]: to,
      }),
    );

  return (
    <CardDialog
      name="place-wounds"
      {...(card === undefined ? { actor: taker } : { card: board.cardFace(card), actor: taker })}
      kicker={t('placeWounds.kicker', { name: taker.name, damage, horror })}
      title={t('placeWounds.title')}
      onCancel={(event) => {
        // React passes `cancel` on to the question this one opened from, which must stay open.
        event.stopPropagation();
        onClose();
      }}
      onClose={onClose}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          onPlaced({
            ...keeps,
            assets: allies
              .map(({ id }) => ({
                cardId: id,
                damage: givenTo(id, 'damage'),
                horror: givenTo(id, 'horror'),
              }))
              .filter((wounds) => wounds.damage + wounds.horror > 0),
          });
        }}
      >
        <ul aria-label={t('placeWounds.where')}>
          <li>
            <p>{taker.name}</p>
            <Kept kind="damage" count={keeps.damage} />
            <Kept kind="horror" count={keeps.horror} />
          </li>
          {allies.map((ally) => (
            <AllyWounds
              key={ally.id}
              board={board}
              ally={ally}
              given={{ damage: givenTo(ally.id, 'damage'), horror: givenTo(ally.id, 'horror') }}
              kept={keeps}
              onGive={(kind, to) => give(ally.id, kind, to)}
            />
          ))}
        </ul>
        <footer>
          <button type="submit">{t('decision.done')}</button>
        </footer>
      </form>
    </CardDialog>
  );
}

/**
 * Whether the wounds `investigator` takes go through the `PlaceWoundsDialog` first: they control an
 * ally and there are wounds to place. Direct wounds never ask (the engine places them on the
 * investigator), so a caller asks only for wounds the players may assign.
 */
export function placesWounds(
  board: BoardView,
  investigator: InvestigatorId | undefined,
  damage: number,
  horror: number,
): investigator is InvestigatorId {
  return (
    investigator !== undefined && damage + horror > 0 && alliesOf(board, investigator).length > 0
  );
}

/** What stays on the investigator of one kind: the token's face and the count, read in words. */
function Kept({ kind, count }: { kind: WoundKind; count: number }) {
  const { t } = useTranslation();
  return (
    <span role="img" aria-label={t(`placeWounds.kept.${kind}`, { count })} data-wounds={kind}>
      <GameToken kind={kind} />
      <data value={count}>{count}</data>
    </span>
  );
}

/**
 * An ally's row: its name over the health and sanity it has left, then a − / + for each kind it
 * has a limit for, raised up to what it can take before defeat and what the investigator still keeps.
 */
function AllyWounds({
  board,
  ally,
  given,
  kept,
  onGive,
}: {
  board: BoardView;
  ally: Ally;
  given: Record<WoundKind, number>;
  kept: Record<WoundKind, number>;
  onGive: (kind: WoundKind, to: number) => void;
}) {
  const { t } = useTranslation();
  const held = board.tokensOn(ally.id);
  const limits = { damage: ally.limits.health, horror: ally.limits.sanity };
  const left = (kind: WoundKind) => (limits[kind] ?? 0) - (held[kind] ?? 0);
  const kinds = (['damage', 'horror'] as const).filter((kind) => limits[kind] !== undefined);
  return (
    <li>
      <p>
        {ally.name}
        <span>
          {kinds.map((kind) => t(`placeWounds.left.${kind}`, { count: left(kind) })).join(' · ')}
        </span>
      </p>
      {kinds.map((kind) => (
        <section
          key={kind}
          aria-label={t(`placeWounds.on.${kind}`, { name: ally.name })}
          data-wounds={kind}
        >
          <button
            type="button"
            aria-label={t('placeWounds.lower', {
              what: t(`placeWounds.on.${kind}`, { name: ally.name }),
            })}
            disabled={given[kind] === 0}
            onClick={() => onGive(kind, given[kind] - 1)}
          >
            −
          </button>
          <GameToken kind={kind} />
          <data value={given[kind]}>{given[kind]}</data>
          <button
            type="button"
            aria-label={t('placeWounds.raise', {
              what: t(`placeWounds.on.${kind}`, { name: ally.name }),
            })}
            disabled={given[kind] >= left(kind) || kept[kind] === 0}
            onClick={() => onGive(kind, given[kind] + 1)}
          >
            +
          </button>
        </section>
      ))}
    </li>
  );
}
