import { useTranslation } from 'react-i18next';
import {
  PRINTED_HAND_SIZE,
  type BoardView,
  type InvestigatorView,
  type PlayerCardCommand,
} from '@arkham/engine';
import { assertNever } from '@arkham/util';
import type { SkippedEffect } from '../state/gameSession';
import { ModalDialog } from './ModalDialog';
import { TaskRows, type TableTask } from './TaskRows';
import './table_tasks.css';

/**
 * The cards each investigator draws as their opening hand (Rules Reference, Setup step 7). The
 * game holds no player cards, so only the dialog tells it.
 */
const OPENING_HAND_SIZE = 5;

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
 * kicker naming why (the setup, the upkeep phase, or "Do this by hand" for a card's effect), one
 * block of jobs per investigator (`TaskRows`), and one brass Done, which closes it whatever is
 * ticked. The upkeep's draw brings the upkeep's other steps done with player cards (Rules
 * Reference 4.3 to 4.5): readying their exhausted cards before it and discarding down to their
 * hand size after it.
 * The scenario start asks each investigator for their opening hand of 5 and its one mulligan.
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
      case 'openingHand':
        groupOf(effect.investigatorId, effect.investigator).tasks.push(
          {
            kind: 'draw',
            text: t('tableTasks.openingHand', { count: OPENING_HAND_SIZE }),
            from: t('tableTasks.openingHandNote'),
          },
          { kind: 'draw', text: t('tableTasks.mulligan'), from: t('tableTasks.mulliganNote') },
        );
        break;
      case 'upkeep': {
        const group = groupOf(effect.investigatorId, effect.investigator);
        group.tasks.push(...upkeepTasks(effect.draw, group.investigator));
        break;
      }
      default:
        assertNever(effect);
    }
  }

  const kicker = kickerOf(effects);
  return (
    <ModalDialog aria-labelledby="table-tasks-title" data-dialog="table-tasks" onCancel={onDone}>
      <hgroup>
        <p>{t(kicker)}</p>
        <h2 id="table-tasks-title">{t('tableTasks.title')}</h2>
      </hgroup>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          onDone();
        }}
      >
        {groups.map(({ key, investigator, name, tasks }) => (
          <TaskRows
            key={key}
            {...(name === undefined
              ? { label: t('tableTasks.byHand') }
              : {
                  investigator: { name, ...(investigator?.image && { image: investigator.image }) },
                })}
            tasks={tasks}
          />
        ))}
        <footer>
          <button type="submit">{t('tableTasks.done')}</button>
        </footer>
      </form>
    </ModalDialog>
  );
}

/**
 * Why the dialog opens, as its kicker: the setup when a game starts, the upkeep phase, or else a
 * card's effect to do by hand.
 */
function kickerOf(effects: readonly SkippedEffect[]): string {
  if (effects.some(({ kind }) => kind === 'openingHand')) return 'tableTasks.setup';
  if (effects.some(({ kind }) => kind === 'upkeep')) return 'tableTasks.upkeep';
  return 'tableTasks.byHand';
}
