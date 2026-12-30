import type { ReactNode } from 'react';
import type { CardImagePath } from '@arkham/engine';
import { InvestigatorArt } from '../investigators/InvestigatorArt';
import './task_rows.css';

/**
 * What a job at the table is about, which picks its icon (task_rows.css): readying cards, drawing,
 * gaining a resource, discarding from the hand (the hand size check too), searching the deck, playing a card, an asset
 * in play, reading the campaign guide, or another card effect.
 */
type TaskKind =
  'ready' | 'draw' | 'resource' | 'discard' | 'search' | 'play' | 'asset' | 'codex' | 'effect';

/** One job the players do at the table: what kind it is, what to do and a quieter note under it. */
export interface TableTask {
  readonly kind: TaskKind;
  /** What to do: a line of text, or a card's own text, one line per span. */
  readonly text: ReactNode;
  /** The card that asked for it, or what else the players need to know. */
  readonly from?: string;
  /**
   * Whether nothing is left to do, as the app already did it or a card forbids it (no resource at
   * Xochimilco): its box comes ticked, and the players can't untick it.
   */
  readonly done?: true;
  /**
   * For a box the app acts on (the upkeep's resource, given as the page closes): whether it is
   * ticked, and what ticking or unticking it does. Without it the box is only the players' list.
   */
  readonly tick?: { readonly ticked: boolean; readonly onTick: (ticked: boolean) => void };
}

/**
 * What `TaskRows` lists and what names the rows: whose jobs they are, shown as their legend (the
 * investigator's name and their card's picture), a heading shown as the legend (`legend`, for a
 * page with several groups of rows), or a plain name when they belong to nobody the dialog doesn't
 * already name.
 */
type TaskRowsProps = { readonly tasks: readonly TableTask[] } & (
  | { readonly investigator: { readonly name: string; readonly image?: CardImagePath } }
  | { readonly legend: string }
  | { readonly label: string }
);

/**
 * The jobs one investigator, or nobody in particular, does at the table (MF.4), as every dialog
 * that leaves something to the players lists them (`TableTaskGroups`, `ByHandPage`, `StepPages`):
 * ruled lines like a printed checklist, each with a box to tick off at its start and its icon at its
 * end, under the
 * investigator's round portrait and name when the dialog names them nowhere else. The boxes are
 * only the players' own list: the game can't check the table, so ticking them answers nothing, unless the
 * page acts on one (`TableTask.tick`). A job the app already did comes ticked for good
 * (`TableTask.done`).
 */
export function TaskRows(props: TaskRowsProps) {
  const { tasks } = props;
  const investigator = 'investigator' in props ? props.investigator : undefined;
  return (
    <fieldset data-choices data-tasks {...('label' in props && { 'aria-label': props.label })}>
      {investigator !== undefined && (
        <legend>
          <InvestigatorArt image={investigator.image} />
          {investigator.name}
        </legend>
      )}
      {'legend' in props && <legend>{props.legend}</legend>}
      {tasks.map(({ kind, text, from, done, tick }, index) => (
        // One step can ask for the same job twice, so the position keeps the keys apart.
        <label key={index} data-task={kind} {...(done && { 'data-done': true })}>
          <input
            type="checkbox"
            {...(done && { defaultChecked: true, disabled: true })}
            {...(tick && {
              checked: tick.ticked,
              onChange: (event) => tick.onTick(event.target.checked),
            })}
          />
          <span data-part="key" aria-hidden="true" />
          <span>
            {text}
            {from !== undefined && (
              <>
                {/* A space, so the row's name reads "Draw 1 card Your House". */}{' '}
                <span data-part="note">{from}</span>
              </>
            )}
          </span>
        </label>
      ))}
    </fieldset>
  );
}
