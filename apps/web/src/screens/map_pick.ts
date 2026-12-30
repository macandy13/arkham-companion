import { useState } from 'react';
import type { TFunction } from 'i18next';
import type { StoreApi } from 'zustand/vanilla';
import { assertNever, keyOf } from '@arkham/util';
import {
  attachedTo,
  move,
  moveLocationOnMap,
  placeLocation,
  placeLocationInFrontOf,
  spawnEnemyAt,
  type BoardView,
  type DecisionId,
  type InstanceId,
  type MapId,
  type PutLocationIntoPlay,
} from '@arkham/engine';
import type { AppState, MapPick, OpenGame } from '../state/app_state';
import type { AnswerPlaces, PlacePick } from '../map/MapBoard';
import { moveByCardTargets } from '../map/moveByCard';
import { optionLabel } from './DecisionDialog';

/**
 * What a tap on the map does while the players pick there, whichever started the pick: a card's
 * action the store keeps (`OpenGame.picking`: spawn, place, attach, move a location or an
 * investigator) or the open decision's locations or places. The game screen hands it to the
 * map as it is, so the map never needs to know where a pick came from.
 */
interface MapTap {
  /** The strip that names a pick a card's action started, with Cancel (`MapPickStrip`). */
  readonly strip?: { readonly label: string; readonly prompt: string };
  /** The locations a tap may pick (`MapBoard.pickable`); left out, any the pick allows. */
  readonly pickable?: readonly InstanceId[];
  /** What a tap on a location does (`MapBoard.onPick`). */
  readonly onPick?: (location: InstanceId) => void;
  /** What a tap on a free place does (`MapBoard.onPickPlace`). */
  readonly onPickPlace?: (map: MapId, place: PlacePick) => void;
  /** The location being moved on its map (`MapBoard.moving`). */
  readonly moving?: InstanceId;
  /** The cells the open decision's options put a card in (`MapBoard.answerPlaces`). */
  readonly answerPlaces?: AnswerPlaces;
}

/**
 * The map pick on the game screen (`useMapPick`): the tap it gives the map, whether a pick is open
 * (which lowers the decision's dialog and brings the whole map back) and how the dialog lowers
 * itself onto the map or rises off it.
 */
export interface MapPickState {
  /** What a tap on the map does now. */
  readonly tap: MapTap;
  /** A pick is open, which lowers the decision's dialog and brings the whole map back. */
  readonly active: boolean;
  /** The enemy being spawned, which the board marks while its locations wait for the tap. */
  readonly spawning?: InstanceId;
  /** The decision's dialog lowered onto the map (`true`) or raised off it. */
  readonly onPicking: (to: boolean) => void;
}

/**
 * The one map pick of the game screen. A decision whose options are locations starts in its
 * dialog and moves to the map when the players lower it; one whose options are places on the map
 * (a card put in a map cell) starts on the map, and raising its dialog keeps it up. A card's action
 * picks through the store and lowers the dialog too; raising the dialog gives that pick up.
 */
export function useMapPick(
  store: StoreApi<AppState>,
  open: OpenGame | undefined,
  t: TFunction,
): MapPickState {
  const [pickingFor, setPickingFor] = useState<DecisionId>();
  const [raisedFor, setRaisedFor] = useState<DecisionId>();
  const board = open?.board;
  const storePick = board && open.picking;
  const decision = board?.decisions[0];
  const pending = open?.state.pending[0]?.id;
  const places = decision?.places;
  const pickingPlaces =
    places !== undefined &&
    pending !== undefined &&
    (pickingFor === pending || raisedFor !== pending);
  const pickingLocations =
    decision?.locations !== undefined && pending !== undefined && pickingFor === pending;
  const onPicking = (to: boolean) => {
    setPickingFor(to ? pending : undefined);
    setRaisedFor(to ? undefined : pending);
    // Raising the dialog gives up a pick its page started (a drawn treachery's Attach).
    if (!to && storePick !== undefined) store.getState().cancelPick();
  };
  // An option on the map carries no counts or follow-up choice, so its name alone answers it.
  const answer = (option: string) => {
    setPickingFor(undefined);
    void store.getState().actions.answer(option);
  };
  const tap: MapTap = storePick
    ? storePickTap(store, board, storePick, t)
    : pickingPlaces && decision !== undefined && places !== undefined
      ? {
          answerPlaces: {
            places: Object.entries(places).map(([option, place]) => ({
              option,
              label: optionLabel(t, decision, option),
              mapId: place.mapId,
              at: place.at,
              priced: place.priced === true,
            })),
            onPick: answer,
          },
        }
      : pickingLocations && decision !== undefined
        ? {
            pickable: Object.values(decision.locations ?? {}),
            // A tap on a tile the decision doesn't offer raises its dialog again.
            onPick: (location) => {
              setPickingFor(undefined);
              const option = keyOf(decision.locations ?? {}, location);
              if (option !== undefined) answer(option);
            },
          }
        : {};
  return {
    tap,
    active: storePick !== undefined || pickingPlaces || pickingLocations,
    ...(storePick?.kind === 'spawn' && { spawning: storePick.enemy.id }),
    onPicking,
  };
}

/** The tap of a pick a card's action started (`OpenGame.picking`), which ends it before it acts. */
function storePickTap(
  store: StoreApi<AppState>,
  board: BoardView,
  pick: MapPick,
  t: TFunction,
): MapTap {
  const { actions, cancelPick } = store.getState();
  const done = () => cancelPick();
  switch (pick.kind) {
    case 'spawn':
      return {
        strip: {
          label: t('encounter.spawnLabel'),
          prompt: t('encounter.spawnPrompt', { card: pick.enemy.name }),
        },
        onPick: (location) => {
          done();
          void actions.perform(spawnEnemyAt(pick.enemy.id, location));
        },
      };
    case 'place':
      return {
        strip: {
          label: t('encounter.placeLabel'),
          prompt: t('encounter.placePrompt', { card: pick.location.name }),
        },
        onPickPlace: (map, place) => {
          done();
          void actions.perform(placementOf(pick.location.id, map, place));
        },
      };
    case 'attach':
      return {
        strip: {
          label: t('encounter.attachLabel'),
          prompt: t('encounter.attachPrompt', { card: pick.card.name }),
        },
        pickable: board.locations.map(({ id }) => id),
        onPick: (location) => {
          done();
          void actions.perform(move(pick.card.id, attachedTo(location)));
        },
      };
    case 'moveLocation':
      return {
        strip: {
          label: t('location.moveOnMap.label'),
          prompt: t('location.moveOnMap.prompt', { location: pick.location.name }),
        },
        moving: pick.location.id,
        onPickPlace: (_map, place) => {
          // Only the location's own map offers places, and no lane.
          if (place.kind !== 'cell') return;
          done();
          void actions.perform(moveLocationOnMap(pick.location.id, place.at));
        },
      };
    case 'moveByCard': {
      const mover = board.investigator(pick.investigator);
      return {
        strip: {
          label: t('moveByCard.label'),
          prompt: t('moveByCard.prompt', { investigator: mover.name }),
        },
        pickable: moveByCardTargets(board, mover.id),
        onPick: (location) => {
          done();
          void actions.move(location, { byCard: mover.id });
        },
      };
    }
    default:
      return assertNever(pick);
  }
}

/** The command that puts the location `location` into play where the players picked (`PlacePick`). */
function placementOf(location: InstanceId, map: MapId, place: PlacePick): PutLocationIntoPlay {
  switch (place.kind) {
    case 'cell':
      return placeLocation(location, map, place.at);
    case 'lane':
      return placeLocationInFrontOf(location, map, place.inFrontOf);
    default:
      return assertNever(place);
  }
}
