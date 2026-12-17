import type { Key, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

/** One row of a `ChoiceRows` or `TickRows` list. */
export interface ChoiceRow<K extends Key> {
  readonly key: K;
  /** What the row picks, its accessible name. */
  readonly label: ReactNode;
  /**
   * The row's key column, as the guide prints it ("R1", "—"); left out, the column shows a tick
   * once the row is picked.
   */
  readonly mark?: string;
  /** A quieter line under the label (what a line of a card says). */
  readonly note?: ReactNode;
  /** The game's own pick, tagged "from the game" like a decision's suggested answer. */
  readonly fromTheGame?: boolean;
}

/**
 * Pick one of a few (MI.3): the guide's choice rows, as a decision's answers look (MD.2c), with the
 * browser's radio buttons kept for keyboards and screen readers but hidden. Each row is a framed
 * line with its key column, what it picks and, for the game's pick, "from the game"; the picked
 * row is outlined in ink. The resolutions, an interlude's questions, a campaign change's choice
 * and every other single pick on paper take it, so a pick looks and taps the same everywhere.
 */
export function ChoiceRows<K extends Key>({
  legend,
  name,
  rows,
  picked,
  onPick,
  children,
  ...named
}: GroupName & {
  /** The radios' group name, unique on the page. */
  name: string;
  rows: readonly ChoiceRow<K>[];
  picked: K | undefined;
  onPick: (key: K) => void;
  /**
   * A last row of the caller's own after the rows, as a `div` holding a radio of the same `name`
   * (the Remind dialog's line for the players' own words, which a label can't hold).
   */
  children?: ReactNode;
}) {
  return (
    <fieldset data-choices {...named}>
      {legend !== undefined && <legend>{legend}</legend>}
      {rows.map((row) => (
        <Row key={row.key} row={row}>
          <input
            type="radio"
            name={name}
            checked={row.key === picked}
            onChange={() => onPick(row.key)}
          />
        </Row>
      ))}
      {children}
    </fieldset>
  );
}

/**
 * What names a list of rows: its own `legend`, or, in a form whose row heading already names it
 * (Settings, the Remind dialog), that heading (`aria-labelledby`) or a name of its own (`aria-label`).
 */
type GroupName =
  | { legend: string; 'aria-labelledby'?: never; 'aria-label'?: never }
  | { legend?: never; 'aria-labelledby': string; 'aria-label'?: never }
  | { legend?: never; 'aria-labelledby'?: never; 'aria-label': string };

/**
 * Pick any of a list (MI.3): `ChoiceRows`' framed rows with hidden checkboxes, a tick in the key
 * column of each row picked, as the collection's packs.
 */
export function TickRows<K extends Key>({
  legend,
  rows,
  picked,
  onToggle,
}: {
  legend: string;
  rows: readonly ChoiceRow<K>[];
  picked: ReadonlySet<K>;
  onToggle: (key: K, on: boolean) => void;
}) {
  return (
    <fieldset data-choices>
      <legend>{legend}</legend>
      {rows.map((row) => (
        <Row key={row.key} row={row}>
          <input
            type="checkbox"
            checked={picked.has(row.key)}
            onChange={(event) => onToggle(row.key, event.currentTarget.checked)}
          />
        </Row>
      ))}
    </fieldset>
  );
}

/** One framed row: its hidden `children` input, key column, label with its note, and tag. */
function Row<K extends Key>({ row, children }: { row: ChoiceRow<K>; children: ReactNode }) {
  const { t } = useTranslation();
  return (
    <label>
      {children}
      {/* The key repeats what the label says, so a screen reader reads the label alone. */}
      <span data-part="key" aria-hidden="true">
        {row.mark}
      </span>
      <span>
        {row.label}
        {row.note !== undefined && (
          <>
            {/* A space, so the row's name reads "Line 2 You cannot move …". */}{' '}
            <span data-part="note">{row.note}</span>
          </>
        )}
      </span>
      {row.fromTheGame === true && (
        <>
          {/* A space, so the row's name reads "No resolution from the game". */}{' '}
          <em>{t('decision.fromTheGame')}</em>
        </>
      )}
    </label>
  );
}
