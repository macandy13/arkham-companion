import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  type AssetLimits,
  type BoardView,
  type CardFaceView,
  type InvestigatorId,
  type InvestigatorView,
  type MapEnemyView,
} from '@arkham/engine';
import { range } from '@arkham/util';
import { ActionButton, ActionGroup } from '../screens/ActionRow';
import { useCardPicture } from '../catalog/cardImages';
import {
  classOf,
  type PrintedInvestigator,
  type SoakAssetDef,
  type WeaknessDef,
} from '@arkham/carddata';
import { InvestigatorFace, type InvestigatorFaceShape } from './InvestigatorFace';
import { PlayArea } from './PlayArea';
import { AllyRows } from './AllyRows';
import { PutAssetDialog } from './PutAssetIntoPlay';
import { ThreatArea } from './ThreatArea';
import { TurnControls } from './TurnControls';
import { DrawWeakness, DrawWeaknessDialog, WeaknessPicks } from './DrawWeakness';
import { InvestigatorCard, WholeCard } from './InvestigatorCard';
import { CardZoom } from '../screens/CardZoom';
import type { ShownCard } from '../catalog/cardFace';
import { usePlay } from '../screens/PlayContext';
import { ChaosTokenFace } from '../tokens/ChaosTokenFace';
import { keyName } from '../tokens/keyName';
import { Counters, statusLine } from './Counters';
import { Skills } from './Skills';

/**
 * One investigator: their threat area along the top edge of their card, the card drawn as the top
 * of the printed one (`InvestigatorFace`) with the name and subname on its plates, the four skills
 * on their chain and the counters on a strip of its notebook page. The players hold the card
 * itself, so its abilities and flavour stay off the screen to leave the board its room; a tap on
 * the art shows the whole card with its text (`InvestigatorCard`). Then where they are and how their round goes, the
 * cards they control (`PlayArea`) and their turn controls. Before where they are, a pentagon marks
 * the lead investigator, like the game's lead investigator token, and a bookmark that reminders
 * lie on them (MH.4d2, listed by the header's Reminders), then the keys they control as the chaos
 * tokens they are (`InvestigatorView.keys`, MC8.12b); whose turn it is needs no
 * marker, since their card glows (`data-turn`) and, on a phone, only their turn controls carry
 * the action arrows. Health and sanity show what is left of the printed value, like
 * the dials, while the damage and horror taken lie on them like the tokens on the card. Where the
 * turn dock holds the turn controls (`docked`), the panel leaves them out.
 */
export function InvestigatorPanel({
  board,
  investigator,
  printed,
  weaknesses,
  assets,
  onMoveByCard,
  seat,
  focused,
  onShown,
  onOpen,
  shape,
  whole,
  onTurn,
  lead,
  engaged,
  canStart,
  docked,
}: {
  /** The board the skill tests (`SkillTestDialog`) and the card actions (`TurnControls`) read. */
  board: BoardView;
  investigator: InvestigatorView;
  /** What their card prints besides its stats: the subname and class, once the catalog has them. */
  printed: PrintedInvestigator | undefined;
  /** The weaknesses the whole card offers to draw (`DrawWeakness`). */
  weaknesses: readonly WeaknessDef[] | undefined;
  /** The assets with health or sanity the players can put into play (`AllyRows`, `PutAssetDialog`). */
  assets: readonly SoakAssetDef[] | undefined;
  /** Starts picking where a card effect moves them (`InvestigatorBar`'s `onMoveByCard`). */
  onMoveByCard: ((investigator: InvestigatorId) => void) | undefined;
  /**
   * Where the panel sits on the phone's row of panels, which its dots show, so the players see
   * there is more to swipe to; nothing elsewhere, or in a solo game.
   */
  seat: { at: number; of: number } | undefined;
  /** The phone shows this panel in full (`useFocus`). */
  focused: boolean;
  /** The players swiped this panel into view, on the phone's row of panels (`useSwipedTo`). */
  onShown: (() => void) | undefined;
  /** Opens the phone's detail view on this panel, from a tap on the name. */
  onOpen: ((investigator: InvestigatorId) => void) | undefined;
  /** The card's shape: the phone's compact view has room for the slim strip only. */
  shape: InvestigatorFaceShape;
  /**
   * The whole card shows in place of the compact one (the phone's expanded bar); a tap on its art
   * opens its picture full screen to read (`CardZoom`, MF.5d), since the art is what the page leaves small.
   */
  whole: boolean;
  onTurn: boolean;
  /** They are the lead investigator (`BoardView.lead`). */
  lead: boolean;
  /** The enemies engaged with the investigator, shown in their threat area. */
  engaged: readonly MapEnemyView[];
  /** The players may start this investigator's turn now (`TurnControls`). */
  canStart: boolean;
  /** The turn dock (`TurnDock`) holds the turn controls, so the panel has none. */
  docked: boolean;
}) {
  const { busy } = usePlay();
  const { t } = useTranslation();
  const nameId = useId();
  const picture = useCardPicture(investigator.image, 'landscape');
  const [zoomed, setZoomed] = useState(false);
  const [read, setRead] = useState(false);
  // Picking a weakness: the zoomed card turns its page to the list; the phone's whole card, no
  // dialog itself, opens one.
  const [drawing, setDrawing] = useState(false);
  const [adding, setAdding] = useState(false);
  const section = useSwipedTo(focused, onShown);
  const inPlay = board.cardsIn({ kind: 'playArea', investigatorId: investigator.id });
  const allies = inPlay.filter(hasLimits);
  // The ally rows end in a + of their own; without an ally the whole card offers it.
  const canAddFirst =
    allies.length === 0 && (assets?.length ?? 0) > 0 && investigator.status === 'active';
  const stats = (
    <>
      <Skills board={board} investigator={investigator} />
      <Counters board={board} investigator={investigator} />
    </>
  );
  // What a player card can do to the investigator that the panel has no control for.
  const canMoveByCard = onMoveByCard !== undefined && investigator.status === 'active';
  const cardEffects = ((weaknesses?.length ?? 0) > 0 || canMoveByCard || canAddFirst) && (
    <footer data-part="card-effects">
      <ActionGroup title={t('cardActions.cardEffects')}>
        <DrawWeakness weaknesses={weaknesses} onOpen={() => setDrawing(true)} />
        {canAddFirst && (
          <ActionButton
            icon="add"
            caption={t('allies.addCaption')}
            name={t('allies.add')}
            disabled={busy}
            onClick={() => setAdding(true)}
          />
        )}
        {canMoveByCard && (
          <ActionButton
            icon="move"
            caption={t('moveByCard.caption')}
            name={t('moveByCard.start')}
            disabled={busy}
            onClick={() => {
              setZoomed(false);
              onMoveByCard(investigator.id);
            }}
          />
        )}
      </ActionGroup>
    </footer>
  );
  const reminded = board.remindersOn({ investigator: investigator.id }).length;
  return (
    <section
      ref={section}
      aria-labelledby={nameId}
      data-status={investigator.status}
      data-turn={onTurn || undefined}
      data-focus={focused || undefined}
      data-investigator={investigator.id}
    >
      {seat && (
        <ol aria-hidden="true" data-dots="investigators">
          {range(seat.of).map((other) => (
            <li key={other} data-current={other === seat.at || undefined} />
          ))}
        </ol>
      )}
      <ThreatArea
        board={board}
        investigator={investigator}
        treacheries={board.cardsIn({ kind: 'threatArea', investigatorId: investigator.id })}
        enemies={engaged}
      />
      {whole ? (
        <>
          <WholeCard
            investigator={investigator}
            printed={printed}
            picture={picture}
            nameId={nameId}
          >
            <button
              type="button"
              data-full-card=""
              aria-label={t('cardZoom.open', { name: investigator.name })}
              onClick={() => setRead(true)}
            />
            {stats}
          </WholeCard>
          {read && <CardZoom card={shownCardOf(investigator)} onClose={() => setRead(false)} />}
          {cardEffects}
          {drawing && weaknesses && (
            <DrawWeaknessDialog
              investigator={investigator}
              weaknesses={weaknesses}
              onClose={() => setDrawing(false)}
            />
          )}
        </>
      ) : (
        <article
          data-card="investigator"
          data-picture={picture?.shown ? 'shown' : undefined}
          data-shape={shape}
        >
          <InvestigatorFace
            picture={picture}
            investigatorClass={classOf(printed?.factionCode)}
            shape={shape}
          />
          <button
            type="button"
            data-full-card=""
            aria-label={t('investigators.showCard', { name: investigator.name })}
            onClick={() => setZoomed(true)}
          />
          <header>
            <h3 id={nameId}>
              {onOpen ? (
                <button type="button" onClick={() => onOpen(investigator.id)}>
                  {investigator.name}
                </button>
              ) : (
                investigator.name
              )}
            </h3>
            {printed?.subname && <p>{printed.subname}</p>}
          </header>
          {stats}
        </article>
      )}
      {zoomed && (
        <InvestigatorCard
          investigator={investigator}
          printed={printed}
          picture={picture}
          onClose={() => {
            setDrawing(false);
            setZoomed(false);
          }}
          footer={cardEffects}
          page={
            drawing && weaknesses
              ? {
                  title: t('weakness.draw'),
                  onBack: () => setDrawing(false),
                  content: (
                    <WeaknessPicks
                      investigator={investigator}
                      weaknesses={weaknesses}
                      onDrawn={() => {
                        setDrawing(false);
                        setZoomed(false);
                      }}
                    />
                  ),
                }
              : undefined
          }
        >
          <Skills board={board} investigator={investigator} />
          <Counters board={board} investigator={investigator} whole />
        </InvestigatorCard>
      )}
      <p data-whereabouts="">
        {lead && <span role="img" aria-label={t('investigators.lead')} data-marker="lead" />}
        {reminded > 0 && (
          <span
            role="img"
            aria-label={t('reminders.count', { count: reminded })}
            data-marker="reminders"
          />
        )}
        {investigator.keys?.map((key) => (
          <span key={key} role="img" aria-label={keyName(key, t)} data-key="">
            <ChaosTokenFace token={key} />
          </span>
        ))}
        <span>{statusLine(investigator, onTurn, t)}</span>
      </p>
      <AllyRows board={board} investigator={investigator} cards={allies} assets={assets} />
      <PlayArea
        board={board}
        investigator={investigator}
        cards={inPlay.filter((card) => !hasLimits(card))}
      />
      {adding && assets && (
        <PutAssetDialog
          investigator={investigator}
          assets={assets}
          onClose={() => setAdding(false)}
        />
      )}
      {!docked && (
        <TurnControls
          board={board}
          investigator={investigator}
          onTurn={onTurn}
          canStart={canStart}
        />
      )}
    </section>
  );
}

/**
 * The phone's row of panels, one a screen wide, which the players swipe between: once a panel is
 * mostly in view (`SHOWN_SHARE`) it tells `onShown`, which focuses it, and a panel focused
 * otherwise (the turn moved on) scrolls into view at once, so the row passes no panel between on
 * its way, which would take the focus. Without `onShown` (a wider screen, or the phone's expanded
 * bar, whose dots follow the row themselves) it does nothing. Returns the panel's ref.
 */
function useSwipedTo(focused: boolean, onShown: (() => void) | undefined) {
  const section = useRef<HTMLElement>(null);
  const shown = useRef(onShown);
  const carousel = onShown !== undefined;
  useLayoutEffect(() => {
    shown.current = onShown;
  });
  useLayoutEffect(() => {
    if (carousel && focused)
      section.current?.scrollIntoView?.({ block: 'nearest', inline: 'start', behavior: 'instant' });
  }, [carousel, focused]);
  const focusedNow = useRef(focused);
  useLayoutEffect(() => {
    focusedNow.current = focused;
  });
  useEffect(() => {
    const panel = section.current;
    const row = panel?.parentElement;
    // jsdom has no IntersectionObserver; without one the row only follows the turn.
    if (!carousel || !panel || !row || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting && !focusedNow.current) shown.current?.();
      },
      { root: row, threshold: SHOWN_SHARE },
    );
    observer.observe(panel);
    return () => observer.disconnect();
  }, [carousel]);
  return section;
}

/** The card is an asset with health or sanity, which shows as an ally's row (`AllyRows`). */
function hasLimits(card: CardFaceView): card is CardFaceView & { limits: AssetLimits } {
  return card.limits !== undefined;
}

/** How much of a panel must be in view on the phone's row for it to take the focus. */
const SHOWN_SHARE = 0.6;

/** The investigator's card as the card zoom shows it: their name and the picture of its front. */
function shownCardOf(investigator: InvestigatorView): ShownCard {
  return {
    name: investigator.name,
    code: investigator.code,
    type: 'investigator',
    traits: [],
    ...(investigator.image === undefined ? {} : { image: investigator.image }),
  };
}
