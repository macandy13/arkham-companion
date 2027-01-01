import { useTranslation } from 'react-i18next';
import { deltaText, useCountChange } from './countChange';
import { range } from '@arkham/util';
import { GameToken } from '../tokens/GameToken';
import { DoomMark } from './DoomMark';

/**
 * A big round token on a header card (agenda, act or encounter deck), like the doom and clue tokens
 * on the table (on the deck it counts the cards left): the `count` and, when the card has one, its
 * `threshold` under it ("2 of 7"). `label` says it in words for screen readers, since the token's
 * colour alone says what it counts. A `span`, so it may sit inside a button (the encounter deck).
 * A change of the count while it shows plays its effect (`useCountChange`).
 *
 * On the agenda's newspaper clipping and the act's telegram (`HeaderCard`) the count is written by
 * hand instead, after a small token (`data-part="tally"`), and a low doom threshold is ticked off
 * token by token (`Pips`); the stylesheet (`header_papers.css`) shows one or the other.
 */
export function Token({
  kind,
  count,
  threshold,
  label,
}: {
  kind: 'doom' | 'clue' | 'cards';
  count: number;
  threshold?: number | undefined;
  label: string;
}) {
  const { t } = useTranslation();
  const change = useCountChange(count);
  return (
    <span role="img" aria-label={label} data-token={kind}>
      {kind === 'doom' && <DoomMark />}
      <data key={change?.key} value={count} data-delta={deltaText(change)}>
        {count}
      </data>
      {threshold !== undefined && <span>{t('header.tokenThreshold', { threshold })}</span>}
      {kind === 'doom' && threshold !== undefined && fitsPips(count, threshold) && (
        <Pips count={count} threshold={threshold} />
      )}
      {kind !== 'cards' && (
        <>
          <GameToken kind={kind} data-part="tally" />
          <span data-part="written">
            {t(kind === 'doom' ? 'header.doomWritten' : 'header.cluesNeeded')}
          </span>
        </>
      )}
    </span>
  );
}

/** The highest threshold ticked off token by token, so the row fits beside the clipping's picture. */
const MOST_PIPS = 5;

/** Whether `count` of `threshold` shows as pips: a count past its threshold is written instead. */
function fitsPips(count: number, threshold: number): boolean {
  return threshold <= MOST_PIPS && count <= threshold;
}

/** A place for each doom the agenda takes: the tokens there, then the empty places left. */
function Pips({ count, threshold }: { count: number; threshold: number }) {
  return (
    <span data-part="pips">
      {range(threshold).map((place) =>
        place < count ? (
          <GameToken key={place} kind="doom" />
        ) : (
          <span key={place} data-part="empty" />
        ),
      )}
    </span>
  );
}
