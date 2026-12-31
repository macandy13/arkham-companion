import { useTranslation } from 'react-i18next';
import {
  cannotDrawCards,
  cannotGainResources,
  weaknessTraits,
  PRINTED_HAND_SIZE,
  type BoardView,
  type InvestigatorId,
  type InvestigatorView,
  type PlayerCardCommand,
} from '@arkham/engine';
import { assertNever, romanNumeral } from '@arkham/util';
import { cardTypeList } from '../catalog/card_type_list';
import type { SkippedEffect } from '../state/gameSession';
import { TaskRows, type TableTask } from './TaskRows';

/**
 * The cards each investigator draws as their opening hand (Rules Reference, Setup step 7). The
 * game holds no player cards, so only the dialog tells it.
 */
const OPENING_HAND_SIZE = 5;

/**
 * The by-hand line of a deferred `DamageAsset`, by whether it hits each matching asset or one the
 * investigator picks, and by what it deals.
 */
const DAMAGE_ASSET_KEYS = {
  one: {
    damage: 'skipped.deferred.damageAssetDamage',
    horror: 'skipped.deferred.damageAssetHorror',
  },
  each: {
    damage: 'skipped.deferred.damageEachAssetDamage',
    horror: 'skipped.deferred.damageEachAssetHorror',
  },
} as const;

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
 * The jobs of the "At the table" page (MF.4, a page of the step's dialog, `StepPages`): what the
 * players do with their own cards after a step, which the game can't do as it holds no player
 * cards. One block of jobs per investigator (`TaskRows`), the jobs for nobody in particular (an
 * effect skipped for a missing card) first. Jobs that every investigator listed has alike (MO.3,
 * the upkeep's for two or more) are listed once under "Each investigator", and each investigator's
 * block keeps only what differs (a hand size of their own). The upkeep's draw brings the upkeep's
 * other steps done with player cards (Rules Reference 4.3 to 4.5): readying their exhausted cards
 * before it and discarding down to their hand size after it. Where the page gives the resources
 * the players tick (`resources`), each investigator's resource comes between the two, in the
 * rules' order, and every investigator lists all their jobs, as a card can skip one's resource; an investigator
 * whom a card forbids to gain resources (Xochimilco) gets a row that says so, with nothing to tick. The scenario start asks each investigator for their
 * opening hand of 5 and its one mulligan.
 */
export function TableTaskGroups({
  board,
  effects,
  resources,
}: {
  board: BoardView;
  /** What the last step left to the players (`OpenGame.notices`' `skippedEffects`). */
  effects: readonly SkippedEffect[];
  /**
   * The upkeep's resources the page gives as it closes (`StepPages`' `onAnswer`): who is ticked
   * to gain one, and what ticking an investigator's box does.
   */
  resources?: {
    readonly gaining: ReadonlySet<InvestigatorId>;
    readonly onTick: (investigator: InvestigatorId, ticked: boolean) => void;
  };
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
      case 'DiscardHandDownTo':
        return {
          kind: 'discard',
          text:
            command.keep === 'testedSkillValue'
              ? t('skipped.deferred.discardHandDownToSkillValue')
              : t('skipped.deferred.discardHandDownTo', { count: command.keep }),
        };
      case 'DiscardHandWorth':
        return {
          kind: 'discard',
          text: t(`skipped.deferred.discardHandWorth.${command.of}`, { total: command.atLeast }),
        };
      case 'DiscardEachCardOfType':
        return {
          kind: 'discard',
          text: t('skipped.deferred.discardEachOfType', { cards: cardTypeList(t, command.types) }),
        };
      case 'DiscardEachNonWeakness':
        return { kind: 'discard', text: t('skipped.deferred.discardEachNonWeakness') };
      case 'DiscardAndRedraw':
        return {
          kind: 'draw',
          text: t('skipped.deferred.discardAndRedraw', { count: command.extra }),
        };
      case 'DrawHandUpTo':
        return {
          kind: 'draw',
          text: t('skipped.deferred.drawHandUpTo', { count: command.cards }),
        };
      case 'DiscardFromDeck':
        return {
          kind: 'discard',
          text: t(
            command.removedFromGame === true
              ? 'skipped.deferred.removeFromDeck'
              : 'skipped.deferred.discardFromDeck',
            { count: command.amount },
          ),
        };
      case 'DigForWeakness':
        return { kind: 'search', text: t('skipped.deferred.digForWeakness') };
      case 'ShuffleWeaknessIntoDeck':
        return { kind: 'search', text: t('skipped.deferred.shuffleWeakness') };
      case 'DiscardAsset':
        return { kind: 'asset', text: t('skipped.deferred.discardAsset') };
      case 'ShuffleAssetIntoDeck':
        return {
          kind: 'asset',
          text: t(
            command.damagedNow === true
              ? 'skipped.deferred.shuffleDamagedAssets'
              : command.movingTokens === true
                ? 'skipped.deferred.shuffleAssetMovingTokens'
                : 'skipped.deferred.shuffleAsset',
          ),
        };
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
      case 'DamageAsset':
        return {
          kind: 'asset',
          text: t(DAMAGE_ASSET_KEYS[command.each === true ? 'each' : 'one'][command.stat], {
            amount: command.amount,
            trait: command.trait,
          }),
        };
      case 'ReadCodexEntry':
        return { kind: 'codex', text: t('skipped.deferred.codex', { entry: command.entry }) };
      case 'ReadFlashback':
        return {
          kind: 'codex',
          text: t('skipped.deferred.flashback', { flashback: romanNumeral(command.flashback) }),
        };
      case 'TakeRandomBasicWeakness':
        return {
          kind: 'search',
          text: t(
            command.into === 'deck'
              ? 'skipped.deferred.randomWeaknessIntoDeck'
              : 'skipped.deferred.randomWeakness',
            { trait: weaknessTraits(command).join(t('skipped.deferred.or')) },
          ),
        };
      case 'SearchDeck':
        return {
          kind: 'search',
          text: t(
            command.play === true
              ? 'skipped.deferred.searchAndPlay'
              : command.top === undefined
                ? 'skipped.deferred.search'
                : command.upToAssets === undefined
                  ? 'skipped.deferred.searchTop'
                  : 'skipped.deferred.searchTopForAssets',
            {
              traits: command.traits.join(t('skipped.deferred.or')),
              top: command.top,
              upTo: command.upToAssets,
            },
          ),
        };
      case 'PlayCard':
        return { kind: 'play', text: t('skipped.deferred.play') };
      default:
        return assertNever(command);
    }
  };

  const upkeepTasks = (
    { investigatorId, draw }: Extract<SkippedEffect, { kind: 'upkeep' }>,
    investigator: InvestigatorView | undefined,
  ): TableTask[] => [
    { kind: 'ready', text: t('tableTasks.ready') },
    investigator !== undefined && cannotDrawCards(investigator)
      ? ({ kind: 'draw', text: t('tableTasks.noDraw'), done: true } as const)
      : { kind: 'draw', text: t('skipped.deferred.draw', { count: draw }) },
    ...(resources
      ? [
          investigator !== undefined && cannotGainResources(investigator)
            ? ({ kind: 'resource', text: t('tableTasks.noResource'), done: true } as const)
            : ({
                kind: 'resource',
                text: t('tableTasks.resource'),
                tick: {
                  ticked: resources.gaining.has(investigatorId),
                  onTick: (ticked: boolean) => resources.onTick(investigatorId, ticked),
                },
              } as const),
        ]
      : []),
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
        group.tasks.push(...upkeepTasks(effect, group.investigator));
        break;
      }
      default:
        assertNever(effect);
    }
  }

  const { shared, own } = resources ? { shared: [], own: groups } : sharedTasks(groups);
  return (
    <>
      {own
        .filter(({ name }) => name === undefined)
        .map(({ key, tasks }) => (
          <TaskRows key={key} label={t('tableTasks.byHand')} tasks={tasks} />
        ))}
      {shared.length > 0 && <TaskRows legend={t('tableTasks.each')} tasks={shared} />}
      {own.flatMap(({ key, investigator, name, tasks }) =>
        name === undefined || tasks.length === 0
          ? []
          : [
              <TaskRows
                key={key}
                investigator={{ name, ...(investigator?.image && { image: investigator.image }) }}
                tasks={tasks}
              />,
            ],
      )}
    </>
  );
}

/**
 * The jobs every investigator's group has alike, written the same, and each group's jobs without
 * them; none shared unless two or more investigators have jobs, as one investigator's are only
 * their own. The shared jobs come first, which keeps each list's order as long as what differs
 * comes last: in the upkeep only the hand size can differ, and it is its last job.
 */
function sharedTasks(groups: readonly TaskGroup[]): {
  shared: readonly TableTask[];
  own: readonly TaskGroup[];
} {
  const investigators = groups.filter(({ name }) => name !== undefined);
  const [first, ...others] = investigators;
  if (first === undefined || others.length === 0) return { shared: [], own: groups };
  const sameAs = (task: TableTask) => (other: TableTask) =>
    typeof task.text === 'string' &&
    task.kind === other.kind &&
    task.text === other.text &&
    task.from === other.from;
  const shared = first.tasks.filter((task) =>
    others.every((group) => group.tasks.some(sameAs(task))),
  );
  return {
    shared,
    own: groups.map((group) =>
      group.name === undefined
        ? group
        : { ...group, tasks: group.tasks.filter((task) => !shared.some(sameAs(task))) },
    ),
  };
}

/**
 * Why the page opens, as its kicker: the setup when a game starts, the upkeep phase, or else a
 * card's effect to do by hand.
 */
export function tableTasksKicker(effects: readonly SkippedEffect[]): string {
  if (effects.some(({ kind }) => kind === 'openingHand')) return 'tableTasks.setup';
  if (effects.some(({ kind }) => kind === 'upkeep')) return 'tableTasks.upkeep';
  return 'tableTasks.byHand';
}
