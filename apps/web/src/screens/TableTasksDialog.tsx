import { useTranslation } from 'react-i18next';
import {
  PRINTED_HAND_SIZE,
  type BoardView,
  type InvestigatorView,
  type PlayerCardCommand,
} from '@arkham/engine';
import { assertNever } from '@arkham/util';
import { InvestigatorArt } from '../investigators/InvestigatorArt';
import type { SkippedEffect } from '../state/gameSession';
import { ModalDialog } from './ModalDialog';
import './table_tasks.css';

/**
 * What a job is about, which picks its icon (table_tasks.css): readying cards, drawing, discarding
 * from the hand (the hand size check too), searching the deck, playing a card, an asset in play,
 * reading the campaign guide, or another card effect.
 */
type TaskKind = 'ready' | 'draw' | 'discard' | 'search' | 'play' | 'asset' | 'codex' | 'effect';

/** One job on the dialog: what kind it is, what to do and the card that asked for it, if one did. */
interface TableTask {
  readonly kind: TaskKind;
  readonly text: string;
  readonly from?: string;
}

/**
 * The jobs of one investigator, named by their portrait and name, or those that belong to nobody
 * in particular (an effect skipped for a missing card), without either.
 */
interface TaskGroup {
  readonly key: string;
  readonly investigator?: InvestigatorView;
  readonly name?: string;
  readonly tasks: TableTask[];
}

/**
 * The "At the table" dialog (MF.4): what the players do with their own cards after a step, which
 * the game can't do as it holds no player cards. A page of the guide titled "At the table" under a
 * kicker naming why (the upkeep phase, or "Do this by hand" for a card's effect), one block per
 * investigator with their round portrait, a choice row per job with its icon and the card that
 * asked for it, and one brass Done. The upkeep's draw brings the upkeep's other steps done with
 * player cards (Rules Reference 4.3 to 4.5): readying their exhausted cards before it and
 * discarding down to their hand size after it. The rows can be ticked off as a reminder; Done
 * closes the dialog whatever is ticked, since the game can't check the table.
 */
export function TableTasksDialog({
  board,
  effects,
  onDone,
}: {
  board: BoardView;
  /** What the last step left to the players (`OpenGame.notices`' `skippedEffects`). */
  effects: readonly SkippedEffect[];
  /** Done or Escape: clears the notice, so the dialog closes. */
  onDone: () => void;
}) {
  const { t } = useTranslation();

  const describe = (command: PlayerCardCommand): TableTask => {
    switch (command.type) {
      case 'DrawCards':
        return { kind: 'draw', text: t('skipped.deferred.draw', { count: command.amount }) };
      case 'DiscardFromHand':
        return {
          kind: 'discard',
          text: t(
            command.atRandom ? 'skipped.deferred.discardAtRandom' : 'skipped.deferred.discard',
            { count: command.amount },
          ),
        };
      case 'DiscardAsset':
        return { kind: 'asset', text: t('skipped.deferred.discardAsset') };
      case 'HealAsset':
        return {
          kind: 'asset',
          text: t(
            command.stat === 'damage'
              ? 'skipped.deferred.healAssetDamage'
              : 'skipped.deferred.healAssetHorror',
            { amount: command.amount, trait: command.trait },
          ),
        };
      case 'ReadCodexEntry':
        return { kind: 'codex', text: t('skipped.deferred.codex', { entry: command.entry }) };
      case 'TakeRandomBasicWeakness':
        return {
          kind: 'search',
          text: t('skipped.deferred.randomWeakness', { trait: command.trait }),
        };
      case 'SearchDeck':
        return {
          kind: 'search',
          text: t(
            command.play === true
              ? 'skipped.deferred.searchAndPlay'
              : command.top === undefined
                ? 'skipped.deferred.search'
                : 'skipped.deferred.searchTop',
            { traits: command.traits.join(t('skipped.deferred.or')), top: command.top },
          ),
        };
      case 'PlayCard':
        return { kind: 'play', text: t('skipped.deferred.play') };
      default:
        return assertNever(command);
    }
  };

  const upkeepTasks = (draw: number, investigator: InvestigatorView | undefined): TableTask[] => [
    { kind: 'ready', text: t('tableTasks.ready') },
    { kind: 'draw', text: t('skipped.deferred.draw', { count: draw }) },
    {
      kind: 'discard',
      text: t('tableTasks.handSize', { count: investigator?.handSize ?? PRINTED_HAND_SIZE }),
      from: t('tableTasks.handSizeNote'),
    },
  ];

  const groups: TaskGroup[] = [];
  const groupOf = (key: string, name?: string): TaskGroup => {
    const found = groups.find((group) => group.key === key);
    if (found) return found;
    const investigator = board.investigators.find((inv) => inv.id === key);
    // The jobs for nobody in particular come first, before every investigator's own.
    const group: TaskGroup = { key, investigator, name, tasks: [] };
    if (name === undefined) groups.unshift(group);
    else groups.push(group);
    return group;
  };
  for (const effect of effects) {
    switch (effect.kind) {
      case 'missingCard':
        groupOf('').tasks.push({
          kind: 'effect',
          text: t('skipped.effect', {
            card: effect.card,
            effect: t(`skipped.effects.${effect.effect}`, { defaultValue: t('skipped.anEffect') }),
            missing: effect.missing.join(', '),
          }),
        });
        break;
      case 'deferred': {
        const group = groupOf(effect.command.investigatorId, effect.investigator);
        group.tasks.push({ ...describe(effect.command), from: effect.card });
        break;
      }
      case 'upkeep': {
        const group = groupOf(effect.investigatorId, effect.investigator);
        group.tasks.push(...upkeepTasks(effect.draw, group.investigator));
        break;
      }
      default:
        assertNever(effect);
    }
  }

  const upkeep = effects.some(({ kind }) => kind === 'upkeep');
  return (
    <ModalDialog aria-labelledby="table-tasks-title" data-dialog="table-tasks" onCancel={onDone}>
      <hgroup>
        <p>{t(upkeep ? 'tableTasks.upkeep' : 'tableTasks.byHand')}</p>
        <h2 id="table-tasks-title">{t('tableTasks.title')}</h2>
      </hgroup>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          onDone();
        }}
      >
        {groups.map(({ key, investigator, name, tasks }) => (
          <fieldset
            key={key}
            data-choices
            {...(name === undefined && { 'aria-label': t('tableTasks.byHand') })}
          >
            {name !== undefined && (
              <legend>
                <InvestigatorArt image={investigator?.image} />
                {name}
              </legend>
            )}
            {tasks.map(({ kind, text, from }, index) => (
              // One step can ask for the same job twice, so the position keeps the keys apart.
              <label key={index} data-task={kind}>
                <input type="checkbox" />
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
        ))}
        <footer>
          <button type="submit">{t('tableTasks.done')}</button>
        </footer>
      </form>
    </ModalDialog>
  );
}
