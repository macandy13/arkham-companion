import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  cardImagePath,
  cardName,
  type BoardView,
  type CardImagePath,
  type ReferenceView,
} from '@arkham/engine';
import type { CardCatalog, ReferenceSideTexts } from '@arkham/carddata';
import type { ShownCard } from '../catalog/cardFace';
import { useCardPicture } from '../catalog/cardImages';
import { cardText } from '../catalog/cardText';
import type { OpenGame } from '../state/app_state';
import { CardDialog } from './CardDialog';
import { ScenarioFace } from './ScenarioFace';
import { ScenarioActions } from './ScenarioActions';
import { ScenarioCounterRows } from './ScenarioCounters';
import { ScenarioKeys } from './ScenarioKeys';
import { HandWrittenLog } from './HandWrittenLog';
import { CardStats } from './CardStats';

/**
 * What the card catalog has for the side of the scenario reference card a game plays with
 * (`BoardView.reference`): its printed texts and its picture (`ReferencePictures`), each absent
 * until the catalog has loaded or when the card data has none.
 */
export interface PrintedReference {
  texts?: ReferenceSideTexts;
  picture?: CardImagePath;
}

/** What `catalog` has for the side of the reference card that `reference` names (`PrintedReference`). */
export function printedReferenceOf(
  catalog: CardCatalog,
  reference: ReferenceView,
): PrintedReference {
  const { code, side } = reference;
  const picture = catalog.referencePictures?.[code]?.[side];
  return {
    texts: catalog.references?.[code]?.[side],
    picture: picture === undefined ? undefined : cardImagePath(picture),
  };
}

/**
 * The scenario as an upright card, like the reference card on the table (`ScenarioCard`). Its name
 * (`OpenGame.scenarioNameKey`) is the screen's heading, since the play screen shows no app title:
 * the scenario is what the players are playing. Where the card `opens`, a tap on it, or on its
 * name, which is a button for the keyboard, opens it as a full card to read its rows.
 */
export function ScenarioStatus({
  open,
  board,
  printed,
  opens,
}: {
  open: OpenGame;
  board: BoardView;
  printed: PrintedReference | undefined;
  opens: boolean;
}) {
  const { t } = useTranslation();
  const [zoomed, setZoomed] = useState(false);
  const name = open.scenarioNameKey ? t(open.scenarioNameKey) : t('header.scenario');
  const zoom = () => setZoomed(true);
  return (
    <>
      <ScenarioCard
        reference={board.reference}
        printed={printed}
        onClick={opens ? zoom : undefined}
      >
        <h1>
          {opens ? (
            <button type="button" onClick={zoom}>
              {name}
            </button>
          ) : (
            name
          )}
        </h1>
      </ScenarioCard>
      {zoomed && (
        <ScenarioDetails
          board={board}
          name={name}
          printed={printed}
          onClose={() => setZoomed(false)}
        />
      )}
    </>
  );
}

/**
 * The scenario reference card opened from the header (`ScenarioStatus`), on the card shell
 * (`CardDialog`, MD.6b3):
 * - the upright card beside the page, the same face as in the header, tapped to read it whole;
 * - "Scenario" and the side the game's difficulty plays with as the kicker, its name as the title;
 * - on the page the cards set aside and the victory points so far (`BoardView.victoryPoints`);
 * - one row per symbol token at the page's print size, the token beside its printed text, since
 *   on the card they stay too small to read on a tablet, headed "Chaos tokens" when the keys'
 *   section follows them (`ScenarioKeys`, MC8.12b: each key with where it is and its Move pill);
 * - the scenario's named counters among those values, each changed in its − / + bubble
 *   (`ScenarioCounterRows`, MH.7d);
 * - in a campaign game, the lines and tallies the players write in the campaign log
 *   (`HandWrittenLog`, MH.7e);
 * - its action row (`ScenarioActions`): Counter adds a named counter, Random picks an
 *   investigator at random, and in a campaign game Record and Tally write in the log.
 * The chaos bag has a dialog of its own (`ChaosBagButton`).
 * The card is no instance in play (`BoardView.reference`), so the shell shows it as a `ShownCard`
 * built from its name and picture. Escape and its × close it.
 */
function ScenarioDetails({
  board,
  name,
  printed,
  onClose,
}: {
  board: BoardView;
  name: string;
  printed: PrintedReference | undefined;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { reference } = board;
  const card: ShownCard = {
    // The scenario's display name: the reference card prints it, and the game holds no card name.
    name: cardName(name),
    type: 'scenario',
    traits: [],
    ...(printed?.picture === undefined ? {} : { image: printed.picture }),
  };
  return (
    <CardDialog
      name="scenario"
      card={card}
      drawn={
        <ScenarioCard reference={reference} printed={printed} decorative>
          {/* Inside the card's button, so its name is no second heading; the page's title is. */}
          <span data-part="name">{name}</span>
        </ScenarioCard>
      }
      kicker={
        reference
          ? t('header.scenarioSide', { side: t(`header.referenceSide.${reference.side}`) })
          : t('header.scenario')
      }
      title={name}
      onCancel={onClose}
      onClose={onClose}
    >
      <CardStats
        stats={[
          { label: t('header.setAsideName'), value: board.cardsIn({ kind: 'setAside' }).length },
          { symbol: 'victory', label: t('header.victory'), value: board.victoryPoints },
        ]}
      >
        <ScenarioCounterRows board={board} />
      </CardStats>
      {/* Headed only once the keys' section follows, so a key never reads as one more token. */}
      {reference && board.keys.length > 0 && <h3>{t('header.reference')}</h3>}
      {reference && <ReferenceRows reference={reference} printed={printed} />}
      <ScenarioKeys board={board} />
      <HandWrittenLog board={board} />
      <ScenarioActions board={board} />
    </CardDialog>
  );
}

/**
 * The reference card's rows, one per symbol token: the token's game symbol (named for screen
 * readers) beside its printed text (`printed`, from the card catalog, for the side
 * `BoardView.reference` names), on the card's face and, larger, on its dialog's page.
 */
function ReferenceRows({
  reference,
  printed,
}: {
  reference: ReferenceView;
  printed: PrintedReference | undefined;
}) {
  const { t } = useTranslation();
  return (
    <ul aria-label={t('header.reference')}>
      {reference.rows.map(({ token }) => {
        const text = printed?.texts?.[token];
        return (
          <li key={token} data-chaos-token={token}>
            <span role="img" aria-label={t(`chaosToken.${token}`)} />
            {text !== undefined && <p>{cardText(text)}</p>}
          </li>
        );
      })}
    </ul>
  );
}

/**
 * The face of the scenario reference card: in the Exact card theme our drawing of its frame
 * (`ScenarioFace`) under its title (`children`), the side the game's difficulty plays with and one
 * row per symbol token, the token's game symbol (named for screen readers) beside its printed
 * text (`printed`, from the card catalog, for the side `BoardView.reference` names). A game without
 * a reference card shows only the title. In the card pictures theme the side's picture lies over
 * it all once loaded (`data-picture`), and the stylesheet hides what the picture prints; the
 * rows stay beneath it for assistive technology. Drawn as a dialog's card (`decorative`), whose
 * page repeats its rows, it is hidden from assistive technology. In the header (`data-folder`) the
 * stylesheet makes it the case folder the agenda's and the act's papers came out of, with a tab
 * that says what it is, since its rows would be too small to read there (`header_papers.css`).
 */
function ScenarioCard({
  reference,
  printed,
  onClick,
  decorative = false,
  children,
}: {
  reference: ReferenceView | undefined;
  printed: PrintedReference | undefined;
  onClick?: () => void;
  decorative?: boolean;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const picture = useCardPicture(printed?.picture, 'portrait');
  return (
    <div
      data-card="scenario"
      data-folder={decorative ? undefined : ''}
      data-picture={picture?.shown ? 'shown' : undefined}
      aria-hidden={decorative || undefined}
      onClick={
        onClick &&
        ((event) => {
          if (!(event.target instanceof Element && event.target.closest('button'))) onClick();
        })
      }
    >
      <ScenarioFace set={reference?.encounterSet} />
      {!decorative && (
        <span data-part="tab" aria-hidden="true">
          {t('header.scenario')}
        </span>
      )}
      {children}
      {reference && (
        <>
          <p>{t(`header.referenceSide.${reference.side}`)}</p>
          <ReferenceRows reference={reference} printed={printed} />
        </>
      )}
      {picture && (
        <img src={picture.url} alt="" onLoad={picture.onLoad} onError={picture.onError} />
      )}
    </div>
  );
}
