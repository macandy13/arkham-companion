import { cardTextsOf, classOf, printedInvestigatorOf } from '@arkham/carddata';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';
import { useStore } from 'zustand';
import type { StoreApi } from 'zustand/vanilla';
import { assertNever, keyOf } from '@arkham/util';
import {
  attachedTo,
  gainResources,
  isUpkeepDraw,
  move,
  type DecisionId,
  type Reliance,
  type EncounterCardView,
  gameId as toGameId,
  type InstanceId,
  type InvestigatorId,
  type MapId,
  type PutLocationIntoPlay,
  spawnEnemyAt,
  moveLocationOnMap,
  placeLocation,
  placeLocationInFrontOf,
} from '@arkham/engine';
import { noticeOf, type AppState } from '../state/appStore';
import { useCatalog, type CatalogSource } from '../catalog/useCatalog';
import { CardTextsContext, type CardTextLookup } from '../catalog/cardTexts';
import { TableProfileContext, useTableProfileOf } from '../catalog/table_profile';
import {
  InvestigatorClassContext,
  type InvestigatorClassLookup,
} from '../investigators/investigator_class';
import { InvestigatorBar } from '../investigators/InvestigatorBar';
import { TurnDock } from '../investigators/TurnDock';
import { LocationFocus } from '../map/LocationFocus';
import { MapBoard, type DraggedMove, type PlacePick } from '../map/MapBoard';
import { DecisionDialog, optionLabel } from './DecisionDialog';
import { DecisionHostContext } from './DetailsDialog';
import { DetailControls } from './DetailControls';
import { GameHeader } from './GameHeader';
import { printedReferenceOf } from './ScenarioStatus';
import { GameStatus } from './GameStatus';
import { moveByCardTargets } from '../map/moveByCard';
import { MapPickPrompt } from './MapPickPrompt';
import { MapStrip } from './MapStrip';
import { RejectionToast } from './RejectionToast';
import { ResolutionPrompt } from '../campaign/ResolutionPrompt';
import { useJustDrawn } from '../encounter/justDrawn';
import { closingSeconds, loadSettings } from '../settings/settings';
import { StepPages } from './StepPages';
import { MoveNotice } from './MoveNotice';
import { ExploredLocationPrompts } from '../encounter/ExploredLocationPrompts';
import { useDetailView } from './useDetailView';
import { usePhone } from './usePhone';
import { useVerticalSwipe } from './useVerticalSwipe';
import { swipeAction } from './detailSwipe';
import './game.css';
import { PlayProvider } from './PlayContext';
import { DoneByAppContext } from './ReverseSidePage';
import { askingOf, changesAsking } from '../log/gameLog';

/**
 * Route `/game/:id`: loads the game named in the URL (so deep links and reloads work)
 * and shows the board layout of product.md "UI concept": the header, the status row, the map, the investigator bar,
 * the first open decision as a dialog, the reason when an action is refused, and what a step did and
 * left to the players as the pages of one dialog (`StepPages`). Until the game is open it says so, and
 * a game it cannot play (its scenario is not in the catalog) gets a warning instead of a board.
 *
 * On a phone held upright the board starts as the compact view (the stylesheet's phone blocks); a
 * tap on a header card, the map's expand button or the investigator's name opens the detail view
 * on it (`useDetailView`, `data-view` names its row): the header or the investigator bar expands
 * in place over the shrunk map, its places or panels snapped sideways, while the map takes the
 * whole screen (`DetailControls`) with a strip above and below it (`MapStrip`). A swipe down on
 * the header or up on the investigators expands them too, and the opposite swipe folds them
 * (`useVerticalSwipe`, `swipeAction`). A tap on a
 * location there or in the compact view shows that location in the map row (`LocationFocus`), the
 * location mode, until the players go back to the map; while they choose where an enemy spawns,
 * or pick the answer to the open decision on the map (`DecisionView.locations`), the map shows,
 * its pickable locations lit. Picking belongs to the decision it was started for, so the next
 * one opens raised; a tap on a location the decision cannot pick raises the dialog again. A
 * details dialog whose action raised the decision shows it in its own page instead
 * (`DecisionHostContext`), and the screen's decision dialog stays shut until it closes. The
 * scenario card's texts come from the card `catalog`.
 */
export function GameScreen({
  store,
  catalog,
}: {
  store: StoreApi<AppState>;
  catalog: CatalogSource;
}) {
  const { t } = useTranslation();
  const cards = useCatalog(catalog);
  const cardTexts = useMemo<CardTextLookup>(
    () => (cards.status === 'ready' ? (code) => cardTextsOf(cards.catalog, code) : () => undefined),
    [cards],
  );
  const investigatorClass = useMemo<InvestigatorClassLookup>(
    () =>
      cards.status === 'ready'
        ? (code) => classOf(printedInvestigatorOf(cards.catalog, code)?.factionCode)
        : () => undefined,
    [cards],
  );
  // The route only matches with an `:id` segment; the fallback only satisfies the type.
  const gameId = toGameId(useParams().id ?? '');
  const current = useStore(store, (s) => s.current);
  const open = current?.gameId === gameId ? current : undefined;
  const tableProfile = useTableProfileOf(open?.board, cardTexts);
  const phone = usePhone();
  const detail = useDetailView();
  const [pickingFor, setPickingFor] = useState<DecisionId>();
  // A decision that puts a card in a map cell starts on the map; raising its dialog keeps it up.
  const [raisedFor, setRaisedFor] = useState<DecisionId>();
  const [hosted, setHosted] = useState(false);
  /**
   * The asking of a question whose page of what came before it (`before`) the players have read,
   * by its decision id and where the log requested it: a revelation's id comes back when its card
   * is drawn again, which asks anew.
   */
  const [readBefore, setReadBefore] = useState<string>();
  const [shownInvestigator, setShownInvestigator] = useState<InvestigatorId>();
  // Read once: the setting changes only on the Settings screen, which the board is left for.
  const [closesAfter] = useState(() => closingSeconds(loadSettings().pagesClose));
  // The pawn's last dragged move, with the log's length right after it (`MoveNotice`).
  const [dragged, setDragged] = useState<{ move: DraggedMove; entries: number }>();
  const boardElement = useRef<HTMLDivElement>(null);
  const resolving = open?.board?.resolving?.id;
  const pending = open?.state.pending[0]?.id;
  const justDrawn = useJustDrawn(
    open?.board && {
      ...(resolving === undefined ? {} : { card: resolving }),
      ...(pending === undefined ? {} : { decision: pending }),
    },
  );
  const detailTarget = phone ? detail.target : undefined;
  // The expanded header leaves the map and the investigator in view, so they open their rows from there.
  const showDetail = phone ? (detailTarget ? detail.go : detail.open) : undefined;

  useEffect(() => {
    void store.getState().openGame(gameId);
  }, [store, gameId]);

  // The whole-screen map takes every touch for panning, so only the board beside it swipes. The
  // board element only exists once the game has a board, so that turns the listeners on too.
  useVerticalSwipe(
    boardElement,
    showDetail !== undefined && detailTarget?.row !== 'map' && open?.board !== undefined,
    (swipe) => {
      if (!open?.board || !showDetail) return;
      const action = swipeAction(swipe, detailTarget?.row, open.board);
      if (action === 'close') detail.close();
      else if (action) showDetail(action);
    },
  );

  // Turned sideways the phone shows the whole board, so the hidden view closes with its entry.
  const { close: closeDetail } = detail;
  const detailOpen = detail.target !== undefined;
  useEffect(() => {
    if (!phone && detailOpen) closeDetail();
  }, [phone, detailOpen, closeDetail]);

  // Only a playable game has a board to read, so the board's parts get one and never check.
  if (!open?.board) {
    return (
      <>
        <h1>{t('app.title')}</h1>
        {open ? <p role="alert">{t('game.unplayable')}</p> : <p>{t('header.noGame')}</p>}
      </>
    );
  }
  const { board } = open;
  const [decision] = board.decisions;
  const changesBefore = (reliance: Reliance) =>
    pending !== undefined && open.log
      ? changesAsking(t, open.log.ctx, open.log.state, open.log.entries, pending, reliance)
      : undefined;
  const doneByApp = decision?.kind === 'reverseSide' ? (changesBefore('display')?.lines ?? []) : [];
  // What the step did before a drawn card's question (the mythos phase's doom) is a page of its
  // own ahead of the question, so the players read it before the card rather than after its
  // question, and the question's dialog tells only the card.
  // A location the asking step put into play or revealed is read before the question too (the
  // Attic before its horror), with what that step did; but for an advancing card's back, whose own
  // page tells what it did, so the players read the back through before turning to the locations.
  const asking =
    pending !== undefined && open.log ? askingOf(open.log.entries, pending) : undefined;
  const unread = decision !== undefined && asking !== undefined && readBefore !== asking;
  const locationsBefore =
    unread && !isUpkeepDraw(decision) && decision.kind !== 'reverseSide'
      ? (noticeOf(open, 'newLocations')?.locations ?? []).filter(({ id }) =>
          board.locations.some((location) => location.id === id),
        )
      : [];
  const before =
    unread && (board.resolving !== undefined || locationsBefore.length > 0)
      ? changesBefore(open.reliance)
      : undefined;
  const readsBefore =
    (before !== undefined && before.lines.length > 0) || locationsBefore.length > 0;
  const spawning = open.picking?.kind === 'spawn' ? open.picking.enemy : undefined;
  const placing = open.picking?.kind === 'place' ? open.picking.location : undefined;
  const attaching = open.picking?.kind === 'attach' ? open.picking.card : undefined;
  const relocating = open.picking?.kind === 'moveLocation' ? open.picking.location : undefined;
  // A location goes into a free place on the map, a treachery onto a location, an enemy spawns at one.
  const putIntoPlay = (card: EncounterCardView) =>
    store
      .getState()
      .startPick(
        card.type === 'location'
          ? { kind: 'place', location: card }
          : card.type === 'treachery'
            ? { kind: 'attach', card }
            : { kind: 'spawn', enemy: card },
      );
  const mover =
    open.picking?.kind === 'moveByCard' ? board.investigator(open.picking.investigator) : undefined;
  const placesToPick = decision?.places;
  const pickingPlaces =
    placesToPick !== undefined &&
    pending !== undefined &&
    (pickingFor === pending || raisedFor !== pending);
  const picking =
    pickingPlaces ||
    (decision?.locations !== undefined && pending !== undefined && pickingFor === pending);
  const onPicking = (to: boolean) => {
    setPickingFor(to ? pending : undefined);
    setRaisedFor(to ? undefined : pending);
    // Raising the dialog gives up a pick its page started (a drawn treachery's Attach).
    if (!to && open.picking !== undefined) store.getState().cancelPick();
  };
  // Any pick on the map lowers the decision's dialog, so the map shows the locations to tap.
  const dialogPicking = picking || open.picking !== undefined;
  const pickable = mover
    ? moveByCardTargets(board, mover.id)
    : attaching
      ? board.locations.map(({ id }) => id)
      : picking
        ? Object.values(decision?.locations ?? {})
        : undefined;
  const pickAnswer = (location: InstanceId) => {
    setPickingFor(undefined);
    // A location option carries no counts or follow-up choice (`chooseLocation`), so its name alone answers it.
    const option = keyOf(decision?.locations ?? {}, location);
    if (option !== undefined) void store.getState().actions.answer(option);
  };
  // The drag's move notice shows only until the next step: the log has grown or shrunk since.
  const draggedNow =
    dragged && dragged.entries === (open.log?.entries.length ?? 0) ? dragged.move : undefined;
  const drawn = noticeOf(open, 'drawnCards');
  const skipped = noticeOf(open, 'skippedEffects');
  const locations = noticeOf(open, 'newLocations');
  // The upkeep draw's question is the upkeep page itself, built from the investigators rather than
  // the step's notices, so it asks again after an Undo back to it: its Done says they drew and
  // gives the resources the players ticked.
  const [drawnAnswer] = decision !== undefined && isUpkeepDraw(decision) ? decision.options : [];
  const upkeepDraw = drawnAnswer !== undefined;
  const focusId = detailTarget?.row === 'map' ? detailTarget.location : undefined;
  // A location that left play, or a location to pick on the map, brings the whole map back.
  const focused =
    spawning || placing || attaching || relocating || picking || mover
      ? undefined
      : board.locations.find(({ id }) => id === focusId);
  const showLocation =
    showDetail && ((location: InstanceId) => showDetail({ row: 'map', location }));

  const host = {
    decision: decision && pending !== undefined ? { view: decision, id: pending } : undefined,
    setHosted,
    picking: dialogPicking,
    onPicking,
  };

  return (
    <PlayProvider
      actions={store.getState().actions}
      busy={open.busy}
      pickOnMap={store.getState().startPick}
    >
      <CardTextsContext.Provider value={cardTexts}>
        <TableProfileContext value={tableProfile}>
          <DoneByAppContext value={doneByApp}>
            <InvestigatorClassContext value={investigatorClass}>
              <DecisionHostContext.Provider value={host}>
                <div
                  id="board"
                  ref={boardElement}
                  data-view={detailTarget?.row}
                  data-spawning={spawning ? true : undefined}
                >
                  <GameHeader
                    open={open}
                    board={board}
                    printedReference={
                      board.reference && cards.status === 'ready'
                        ? printedReferenceOf(cards.catalog, board.reference)
                        : undefined
                    }
                    onOpenCard={
                      showDetail && detailTarget?.row !== 'cards'
                        ? (card) => showDetail({ row: 'cards', card })
                        : undefined
                    }
                    full={detailTarget?.row === 'cards'}
                    poolUnderMap={detailTarget?.row === 'map'}
                    onPutIntoPlay={putIntoPlay}
                  />
                  <GameStatus store={store} open={open} board={board} />
                  <section id="map" aria-labelledby="map-title">
                    <h2 id="map-title">{t('map.title')}</h2>
                    {showDetail && detailTarget?.row !== 'map' && (
                      <button
                        type="button"
                        data-icon="expand"
                        data-detail="expand"
                        aria-label={t('detail.openMap')}
                        onClick={() => showDetail({ row: 'map' })}
                      />
                    )}
                    {detailTarget?.row === 'map' && (
                      <MapStrip board={board} to="cards" onGo={detail.go} />
                    )}
                    {focused ? (
                      <LocationFocus
                        board={board}
                        location={focused}
                        onGo={(location) => detail.go({ row: 'map', location })}
                        onMap={() => detail.go({ row: 'map' })}
                      />
                    ) : (
                      <MapBoard
                        board={board}
                        onPick={
                          spawning
                            ? (location) => {
                                store.getState().cancelPick();
                                void store
                                  .getState()
                                  .actions.perform(spawnEnemyAt(spawning.id, location));
                              }
                            : attaching
                              ? (location) => {
                                  store.getState().cancelPick();
                                  void store
                                    .getState()
                                    .actions.perform(move(attaching.id, attachedTo(location)));
                                }
                              : mover
                                ? (location) => {
                                    store.getState().cancelPick();
                                    void store
                                      .getState()
                                      .actions.move(location, { byCard: mover.id });
                                  }
                                : picking && !pickingPlaces
                                  ? pickAnswer
                                  : undefined
                        }
                        pickable={pickable}
                        onDragMove={(move) => {
                          const now = store.getState().current;
                          // A refused move (too few actions left) leaves the pawn where it was.
                          if (now?.board?.locationOf(move.investigator) !== move.to) return;
                          setDragged({ move, entries: now.log?.entries.length ?? 0 });
                        }}
                        onPickPlace={
                          placing
                            ? (mapId, place) => {
                                store.getState().cancelPick();
                                void store
                                  .getState()
                                  .actions.perform(placementOf(placing.id, mapId, place));
                              }
                            : relocating
                              ? (_mapId, place) => {
                                  // Only the location's own map offers places, and no lane.
                                  if (place.kind !== 'cell') return;
                                  store.getState().cancelPick();
                                  void store
                                    .getState()
                                    .actions.perform(moveLocationOnMap(relocating.id, place.at));
                                }
                              : undefined
                        }
                        moving={relocating?.id}
                        answerPlaces={
                          pickingPlaces && decision
                            ? {
                                places: Object.entries(placesToPick).map(([option, place]) => ({
                                  option,
                                  label: optionLabel(t, decision, option),
                                  mapId: place.mapId,
                                  at: place.at,
                                  priced: place.priced === true,
                                })),
                                onPick: (option) => {
                                  setPickingFor(undefined);
                                  // A place's option carries no counts or follow-up choice, so its name alone answers it.
                                  void store.getState().actions.answer(option);
                                },
                              }
                            : undefined
                        }
                        onOpenLocation={showLocation}
                        follow={shownInvestigator}
                      />
                    )}
                    {/* A location shown alone needs the room for its card; the map's strip leads on. */}
                    {detailTarget?.row === 'map' && !focused && (
                      <MapStrip board={board} to="investigators" onGo={detail.go} />
                    )}
                  </section>
                  {!phone && <TurnDock board={board} />}
                  <section id="investigators" aria-labelledby="investigators-title">
                    <h2 id="investigators-title">{t('investigators.title')}</h2>
                    <InvestigatorBar
                      board={board}
                      onOpen={
                        showDetail && detailTarget?.row !== 'investigators'
                          ? (investigator) => showDetail({ row: 'investigators', investigator })
                          : undefined
                      }
                      whole={detailTarget?.row === 'investigators'}
                      printed={
                        cards.status === 'ready'
                          ? (code) => printedInvestigatorOf(cards.catalog, code)
                          : undefined
                      }
                      weaknesses={cards.status === 'ready' ? cards.catalog.weaknesses : undefined}
                      assets={cards.status === 'ready' ? cards.catalog.soakAssets : undefined}
                      onFocus={setShownInvestigator}
                      docked={!phone}
                      onMoveByCard={(investigator) => {
                        store.getState().startPick({ kind: 'moveByCard', investigator });
                        // The expanded bar covers most of the map, which the players pick the location on.
                        if (detailTarget?.row === 'investigators') detail.close();
                      }}
                    />
                  </section>
                  {detailTarget && (
                    <DetailControls
                      board={boardElement}
                      target={detailTarget}
                      // A location shown alone has its own × back to the map; one × at a time.
                      onClose={focused ? undefined : detail.close}
                    />
                  )}
                  {decision && !hosted && !upkeepDraw && !readsBefore && (
                    <DecisionDialog
                      key={pending}
                      board={board}
                      decision={decision}
                      justDrawn={justDrawn && decision.card?.id === board.resolving?.id}
                      picking={dialogPicking}
                      onPicking={onPicking}
                    />
                  )}
                  <ResolutionPrompt
                    // A new end, after an undo took the last one back, asks again after "Not yet".
                    key={`${open.gameId}-${board.ended}`}
                    store={store}
                    open={open}
                  />
                  <StepPages
                    // Its own key beside the resolution's: two siblings with one key mix them up.
                    key={`steps-${open.gameId}`}
                    board={board}
                    log={open.log}
                    reliance={open.reliance}
                    drawn={drawn?.cards ?? []}
                    skipped={skipped?.effects ?? []}
                    locations={locations?.locations ?? []}
                    onPutIntoPlay={putIntoPlay}
                    onUndo={() => void store.getState().actions.undo()}
                    canUndo={open.canUndo}
                    busy={open.busy}
                    // The questions come first, but in the setup: the opening hands come before the
                    // scenario's own setup (Rules Reference, Setup), which may discard from them.
                    held={decision !== undefined && board.phase !== 'setup' && !upkeepDraw}
                    toldElsewhere={
                      decision?.kind === 'reverseSide' ||
                      (asking !== undefined && readBefore === asking)
                    }
                    locationsRead={asking !== undefined && readBefore === asking}
                    picking={open.picking !== undefined}
                    closesAfter={closesAfter}
                    {...(readsBefore && {
                      ...(before && before.lines.length > 0 && { before }),
                      locationsBefore,
                      onReadBefore: () => setReadBefore(asking),
                    })}
                    {...(drawnAnswer !== undefined && {
                      onAnswer: (gaining) =>
                        void store.getState().actions.answerAfter(
                          gaining.map((investigator) => gainResources(1, investigator)),
                          drawnAnswer,
                        ),
                    })}
                    onDismissDrawn={() => store.getState().dismissNotice('drawnCards')}
                    onDismissTasks={() => store.getState().dismissNotice('skippedEffects')}
                    onDismissLocations={() => store.getState().dismissNotice('newLocations')}
                  />
                  <div id="notices">
                    {draggedNow && (
                      <MoveNotice
                        board={board}
                        move={draggedNow}
                        busy={open.busy}
                        onUndo={() => {
                          setDragged(undefined);
                          void store.getState().actions.undo();
                        }}
                        onMakeFree={() => {
                          setDragged(undefined);
                          void store
                            .getState()
                            .actions.undo()
                            .then(() =>
                              store
                                .getState()
                                .actions.move(draggedNow.to, 'free', draggedNow.spend),
                            );
                        }}
                        onDismiss={() => setDragged(undefined)}
                      />
                    )}
                    {open.picking === undefined && (
                      <ExploredLocationPrompts board={board} onPutIntoPlay={putIntoPlay} />
                    )}
                    {spawning && (
                      <MapPickPrompt
                        label={t('encounter.spawnLabel')}
                        prompt={t('encounter.spawnPrompt', { card: spawning.name })}
                        onCancel={() => store.getState().cancelPick()}
                      />
                    )}
                    {placing && (
                      <MapPickPrompt
                        label={t('encounter.placeLabel')}
                        prompt={t('encounter.placePrompt', { card: placing.name })}
                        onCancel={() => store.getState().cancelPick()}
                      />
                    )}
                    {relocating && (
                      <MapPickPrompt
                        label={t('location.moveOnMap.label')}
                        prompt={t('location.moveOnMap.prompt', { location: relocating.name })}
                        onCancel={() => store.getState().cancelPick()}
                      />
                    )}
                    {attaching && (
                      <MapPickPrompt
                        label={t('encounter.attachLabel')}
                        prompt={t('encounter.attachPrompt', { card: attaching.name })}
                        onCancel={() => store.getState().cancelPick()}
                      />
                    )}
                    {mover && (
                      <MapPickPrompt
                        label={t('moveByCard.label')}
                        prompt={t('moveByCard.prompt', { investigator: mover.name })}
                        onCancel={() => store.getState().cancelPick()}
                      />
                    )}
                    {open.rejection && (
                      <RejectionToast
                        rejection={open.rejection}
                        board={board}
                        onDismiss={() => store.getState().dismissRejection()}
                      />
                    )}
                  </div>
                </div>
              </DecisionHostContext.Provider>
            </InvestigatorClassContext>
          </DoneByAppContext>
        </TableProfileContext>
      </CardTextsContext.Provider>
    </PlayProvider>
  );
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
