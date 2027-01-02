import { cardTextsOf, classOf, printedInvestigatorOf } from '@arkham/carddata';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';
import { useStore } from 'zustand';
import type { StoreApi } from 'zustand/vanilla';
import {
  gainResources,
  isUpkeepDraw,
  type EncounterCardView,
  gameId as toGameId,
  type InstanceId,
  type InvestigatorId,
  type Rejection,
} from '@arkham/engine';
import { noticeOf, type AppState } from '../state/app_state';
import { useCatalog, type CatalogSource } from '../catalog/useCatalog';
import { CardTextsContext, type CardTextLookup } from '../catalog/cardTexts';
import { TableProfileContext, useTableProfileOf } from '../catalog/table_profile';
import {
  InvestigatorClassContext,
  type InvestigatorClassLookup,
} from '../investigators/investigator_class';
import { InvestigatorBar } from '../investigators/InvestigatorBar';
import { TurnDock } from '../investigators/TurnDock';
import { controlsPlace, useTableRoom } from '../investigators/controlsPlace';
import { LocationFocus } from '../map/LocationFocus';
import { MapBoard, type DraggedMove } from '../map/MapBoard';
import { DecisionDialog } from './DecisionDialog';
import { DecisionHostContext } from './DetailsDialog';
import { DetailControls } from './DetailControls';
import { GameHeader } from './GameHeader';
import { printedReferenceOf } from './ScenarioStatus';
import { GameStatus } from './GameStatus';
import { MapPickStrip } from './MapPickStrip';
import { MapStrip } from './MapStrip';
import { RefusalNote } from './RefusalNote';
import { RefusalPage } from './RefusalPage';
import { usePressedControl } from './usePressedControl';
import { ResolutionPrompt } from '../campaign/ResolutionPrompt';
import { useJustDrawn } from '../encounter/justDrawn';
import { closingSeconds, loadSettings } from '../settings/settings';
import { useSettings } from '../settings/useSettings';
import { StepPages } from './StepPages';
import { useDetailView } from './useDetailView';
import { usePhone } from './usePhone';
import { useVerticalSwipe } from './useVerticalSwipe';
import { swipeAction } from './detailSwipe';
import './game.css';
import { PlayProvider } from './PlayContext';
import { DoneByAppContext } from './ReverseSidePage';
import { useMapPick } from './map_pick';
import { changesAskedBefore, useReadBefore } from './read_before';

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
  const room = useTableRoom();
  const detail = useDetailView();
  const mapPick = useMapPick(store, open, t);
  const readBefore = useReadBefore(open, t);
  const [hosted, setHosted] = useState(false);
  const [shownInvestigator, setShownInvestigator] = useState<InvestigatorId>();
  // Read once: the setting changes only on the Settings screen, which the board is left for.
  const [closesAfter] = useState(() => closingSeconds(loadSettings().pagesClose));
  const [{ smallPages, changesShown, investigatorPlace }, updateSettings] = useSettings();
  const freeBoard = {
    free: smallPages === 'leaveBoardFree',
    onFree: (free: boolean) =>
      updateSettings({ smallPages: free ? 'leaveBoardFree' : 'blockBoard' }),
  };
  const pressed = usePressedControl();
  // The refusal whose pressed control no longer shows, told on its page instead of a note.
  const [pagedRefusal, setPagedRefusal] = useState<Rejection>();
  // The pawn's last dragged move, with the log's length right after it (`StepPages`' `moved`).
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
  const doneByApp =
    decision?.kind === 'reverseSide' ? (changesAskedBefore(open, t, 'display')?.lines ?? []) : [];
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
  const focused = mapPick.active ? undefined : board.locations.find(({ id }) => id === focusId);
  const showLocation =
    showDetail && ((location: InstanceId) => showDetail({ row: 'map', location }));

  const host = {
    decision: decision && pending !== undefined ? { view: decision, id: pending } : undefined,
    setHosted,
    picking: mapPick.active,
    onPicking: mapPick.onPicking,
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
                  data-controls={phone ? undefined : controlsPlace(board, room, investigatorPlace)}
                  data-spawning={mapPick.spawning ? true : undefined}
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
                        onPick={mapPick.tap.onPick}
                        pickable={mapPick.tap.pickable}
                        onDragMove={(move) => {
                          const now = store.getState().current;
                          // A refused move (too few actions left) leaves the pawn where it was.
                          if (now?.board?.locationOf(move.investigator) !== move.to) return;
                          setDragged({ move, entries: now.log?.entries.length ?? 0 });
                        }}
                        onPickPlace={mapPick.tap.onPickPlace}
                        moving={mapPick.tap.moving}
                        answerPlaces={mapPick.tap.answerPlaces}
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
                  {decision && !hosted && !upkeepDraw && !readBefore.reads && (
                    <DecisionDialog
                      key={pending}
                      board={board}
                      decision={decision}
                      justDrawn={justDrawn && decision.card?.id === board.resolving?.id}
                      picking={mapPick.active}
                      onPicking={mapPick.onPicking}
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
                    toldElsewhere={decision?.kind === 'reverseSide' || readBefore.read}
                    picking={open.picking !== undefined}
                    closesAfter={closesAfter}
                    freeBoard={freeBoard}
                    pinned={changesShown === 'pinned'}
                    {...(readBefore.reads && {
                      ...(readBefore.before &&
                        readBefore.before.lines.length > 0 && { before: readBefore.before }),
                      locationsBefore: readBefore.locationsBefore,
                      tasksBefore: readBefore.tasksBefore,
                      onReadBefore: readBefore.onRead,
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
                    {...(draggedNow && {
                      moved: {
                        to: draggedNow.to,
                        text: t('moveNotice.moved', {
                          name: board.investigator(draggedNow.investigator).name,
                          location: board.location(draggedNow.to).name,
                          count: draggedNow.actions,
                        }),
                        onMakeFree: () => {
                          setDragged(undefined);
                          void store
                            .getState()
                            .actions.undo()
                            .then(() =>
                              store
                                .getState()
                                .actions.move(draggedNow.to, 'free', draggedNow.spend),
                            );
                        },
                        onDone: () => setDragged(undefined),
                      },
                    })}
                  />
                  {mapPick.tap.strip && (
                    <MapPickStrip
                      label={mapPick.tap.strip.label}
                      prompt={mapPick.tap.strip.prompt}
                      onCancel={() => store.getState().cancelPick()}
                    />
                  )}
                  {open.rejection &&
                    (changesShown === 'pinned' && pagedRefusal !== open.rejection ? (
                      <RefusalNote
                        rejection={open.rejection}
                        board={board}
                        pressed={pressed}
                        onDismiss={() => store.getState().dismissRejection()}
                        onUnpinnable={() => setPagedRefusal(open.rejection)}
                      />
                    ) : (
                      <RefusalPage
                        freeBoard={freeBoard}
                        rejection={open.rejection}
                        board={board}
                        onDismiss={() => store.getState().dismissRejection()}
                      />
                    ))}
                </div>
              </DecisionHostContext.Provider>
            </InvestigatorClassContext>
          </DoneByAppContext>
        </TableProfileContext>
      </CardTextsContext.Provider>
    </PlayProvider>
  );
}
