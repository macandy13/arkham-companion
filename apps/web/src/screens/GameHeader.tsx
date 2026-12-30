import { pursuitAreaOf } from '@arkham/engine';
import { DeckLooksProvider } from '../encounter/DeckLooks';
import { useTranslation } from 'react-i18next';
import { type BoardView, type EncounterCardView } from '@arkham/engine';
import {
  EncounterPiles,
  HeaderPile,
  ScenarioDeckPile,
  SecondEncounterPiles,
  type PileProps,
} from '../encounter/EncounterPiles';
import type { OpenGame } from '../state/app_state';
import { TokenPool } from './TokenPool';
import { ChaosBagButton } from './ChaosBagButton';
import type { HeaderCardKind } from './useDetailView';
import { HeaderSlot } from './HeaderSlot';
import { type PrintedReference, ScenarioStatus } from './ScenarioStatus';
import { AgendaStatus } from './AgendaStatus';
import { ActStatus } from './ActStatus';

/**
 * The play screen's header, laid out like the scenario's cards on the table, centred and each under
 * its label like the playmat's: the pursuit area where the scenario has one (The Depths of Yoth),
 * the encounter deck and its discard pile, a second encounter deck with its own discard pile
 * (`SecondEncounterPiles`), each deck of the scenario's own (`ScenarioDeckPile`), the agenda, the act (each deck's, where a scenario runs several side by
 * side) and the scenario card, the victory display, and the
 * token pool at the right end (`TokenPool`), whose tokens end on the chaos bag (`ChaosBagButton`,
 * MF.7). The scenario's name is the screen's heading. The cards' buttons wait while a
 * step is queued (`OpenGame.busy`), since a second tap would act on whatever the first one leaves
 * open; the agenda's doom and the act's clues change in place through their − / + bubbles. The round, the phase and the buttons that run the game sit in the status
 * row below (`GameStatus`). A tap on the agenda or act opens it on the card shell (`BookDetails`).
 * `board` is the open game's `OpenGame.board`. On a phone's compact view a tap on any of the four
 * cards or on the token pool calls `onOpenCard` instead (the detail view opens on it), so the
 * card's own buttons and dialogs, and the pool's dragging, wait for the detail view; the bag opens
 * its dialog there as anywhere. There the cards show `full`: the agenda and act are already
 * as large as the screen allows, so their action rows sit under them and a tap opens them full
 * screen to read in the card zoom (`CardZoom`, MF.5d) rather than their details; the upright scenario card is too narrow there for its rows, so it still opens
 * its own. `printedReference` is what the card catalog prints on the scenario card's
 * side in play; until it has loaded the card shows its rows without texts. A pile's Spawn or Put
 * into play hands the card to `onPutIntoPlay`, so the players pick where it goes on the map.
 */
export function GameHeader({
  open,
  board,
  printedReference,
  onOpenCard,
  full = false,
  poolUnderMap = false,
  onPutIntoPlay,
}: {
  open: OpenGame;
  board: BoardView;
  printedReference: PrintedReference | undefined;
  onOpenCard?: ((card: HeaderCardKind) => void) | undefined;
  full?: boolean;
  /** The phone's map view: the pool stays in a row under the map at full size, its tokens draggable. */
  poolUnderMap?: boolean;
  onPutIntoPlay: (card: EncounterCardView) => void;
}) {
  const { t } = useTranslation();
  const piles: PileProps = { board, onPutIntoPlay };

  return (
    <DeckLooksProvider>
      <header>
        {/* Left of the encounter deck, where the enemies it holds wait to come back into play. */}
        {board.encounter.pursuit && (
          <HeaderSlot label={t(`header.${pursuitAreaOf(board.encounter)}Area`)}>
            <HeaderPile pile="pursuit" {...piles} />
          </HeaderSlot>
        )}
        <HeaderSlot label={t('header.encounterDeck')} card="encounter" onOpen={onOpenCard}>
          <EncounterPiles {...piles} />
        </HeaderSlot>
        {board.encounter.secondDeck && (
          <HeaderSlot label={t(`encounterDecks.${board.encounter.secondDeck.name}.label`)}>
            <SecondEncounterPiles second={board.encounter.secondDeck} {...piles} />
          </HeaderSlot>
        )}
        {board.encounter.scenarioDecks.map((deck) => (
          <HeaderSlot key={deck.deck} label={t(`scenarioDecks.${deck.deck}`)}>
            <ScenarioDeckPile deck={deck} {...piles} />
          </HeaderSlot>
        ))}
        {/* Keyed by deck, not card, so an open card's dialog outlives the advance it starts. */}
        {board.agendas.map((agenda) => (
          <AgendaStatus
            key={agenda.number ?? 1}
            board={board}
            agenda={agenda}
            full={full}
            piles={piles}
            onOpen={onOpenCard}
          />
        ))}
        {board.acts.map((act) => (
          <ActStatus
            key={act.number ?? 1}
            board={board}
            act={act}
            full={full}
            piles={piles}
            onOpen={onOpenCard}
          />
        ))}
        <HeaderSlot label={t('header.scenario')} card="scenario" onOpen={onOpenCard}>
          <ScenarioStatus
            open={open}
            board={board}
            printed={printedReference}
            opens={!onOpenCard}
          />
          <HeaderPile pile="setAside" {...piles} />
        </HeaderSlot>
        <HeaderSlot label={t('header.victory')}>
          <HeaderPile pile="victoryDisplay" {...piles} />
        </HeaderSlot>
        <TokenPool
          onOpen={poolUnderMap ? undefined : onOpenCard}
          bag={<ChaosBagButton board={board} />}
        />
      </header>
    </DeckLooksProvider>
  );
}
