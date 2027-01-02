import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { assertNever } from '@arkham/util';
import {
  campaign,
  type CampaignCommand,
  type CampaignLog,
  type InvestigatorCode,
  type ProposedChange,
  type StoryValue,
  type SupplyPicks,
} from '@arkham/engine';
import { findScenario, scenarioCardName } from '../scenarios/scenarioCatalog';
import { ChoiceRows } from '../screens/ChoiceRows';
import { TaskRows } from '../screens/TaskRows';
import { flagNoteKey } from './CampaignSheets';
import { SupplyShopPicker } from './SupplyShopPicker';
import type { Stretch } from './interlude_pages';

/** Where a change goes on the log page, which is how the list is grouped. */
type ChangeGroup = 'notes' | 'investigators' | 'chaosBag' | 'atTheTable';

const GROUPS: readonly ChangeGroup[] = ['notes', 'investigators', 'chaosBag', 'atTheTable'];

/**
 * What a resolution or an interlude would write into the campaign log, grouped like the log page,
 * with the steps the players do at the table as rows to tick off (`TaskRows`, MF.4e). A `choice` (a defeat by damage and horror at once,
 * a story card one of several investigators earns) asks the players to pick: `picks` holds the
 * option picked for each, by the change's index, the first until they pick (`confirmedCommands`).
 * An investigator's supply shop (an interlude's `supplyShop`) asks what they buy: `shopPicks`
 * holds each shop's picks by the change's index, nothing until they buy. `idPrefix` keeps the ids
 * and radio names of two lists apart. `only` shows just the changes at those places, still picked
 * by their place in all of `changes`, and no group it leaves empty: an interlude page's share
 * (`interludePages`).
 */
export function ProposedChanges({
  changes,
  picks,
  onPick,
  describe,
  idPrefix,
  shopPicks = new Map(),
  onShopPicks = () => {},
  nameOf = (code) => code,
  only,
}: {
  readonly changes: readonly ProposedChange[];
  readonly picks: ReadonlyMap<number, number>;
  readonly onPick: (index: number, option: number) => void;
  readonly describe: (command: CampaignCommand) => string;
  readonly idPrefix: string;
  readonly shopPicks?: ReadonlyMap<number, SupplyPicks>;
  readonly onShopPicks?: (index: number, picks: SupplyPicks) => void;
  /** The printed name of the investigator a shop is for. */
  readonly nameOf?: (code: InvestigatorCode) => string;
  readonly only?: Stretch;
}) {
  const { t } = useTranslation();
  const indexed = changes
    .map((change, index) => ({ change, index }))
    .filter(({ index }) => only === undefined || (index >= only.from && index < only.to));
  return GROUPS.map((group) => {
    const inGroup = indexed.filter(({ change }) => groupOf(change) === group);
    if ((only !== undefined || group !== 'chaosBag') && inGroup.length === 0) return null;
    return (
      <section key={group} aria-labelledby={`${idPrefix}-${group}`}>
        <h3 id={`${idPrefix}-${group}`}>{t(`resolution.groups.${group}`)}</h3>
        {group === 'atTheTable' ? (
          // The steps the players do at the table are jobs there, in the look of every other.
          <TaskRows
            label={t(`resolution.groups.${group}`)}
            tasks={inGroup.flatMap(({ change }) =>
              change.kind === 'byHand' ? [{ kind: 'effect', text: t(change.textKey) }] : [],
            )}
          />
        ) : (
          <ul>
            {inGroup.length === 0 && <li>{t('resolution.noChange')}</li>}
            {inGroup.map(({ change, index }) => (
              <li key={index}>
                {change.kind === 'byHand' && t(change.textKey)}
                {change.kind === 'command' && describe(change.command)}
                {change.kind === 'supplyShop' && (
                  <SupplyShopPicker
                    name={nameOf(change.code)}
                    shop={change.shop}
                    points={change.points}
                    picks={shopPicks.get(index) ?? {}}
                    onPicks={(next) => onShopPicks(index, next)}
                  />
                )}
                {change.kind === 'choice' && (
                  <ChoiceRows
                    legend={t('resolution.pickOne')}
                    name={`${idPrefix}-choice-${index}`}
                    rows={change.options.map((option, optionIndex) => ({
                      key: optionIndex,
                      label: describe(option),
                    }))}
                    picked={picks.get(index) ?? 0}
                    onPick={(optionIndex) => onPick(index, optionIndex)}
                  />
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    );
  });
}

/**
 * The commands `changes` confirm with `picks` and `shopPicks`: each command, the picked option of
 * each choice and what each investigator bought in a shop.
 */
export function confirmedCommands(
  changes: readonly ProposedChange[],
  picks: ReadonlyMap<number, number>,
  shopPicks: ReadonlyMap<number, SupplyPicks> = new Map(),
): CampaignCommand[] {
  return changes.flatMap((change, index): CampaignCommand[] => {
    if (change.kind === 'command') return [change.command];
    if (change.kind === 'supplyShop')
      return campaign.purchaseCommands(change.shop, change.code, shopPicks.get(index) ?? {});
    if (change.kind !== 'choice') return [];
    const picked = picks.get(index) ?? 0;
    return change.options.slice(picked, picked + 1);
  });
}

function groupOf(change: ProposedChange): ChangeGroup {
  switch (change.kind) {
    case 'byHand':
      return 'atTheTable';
    // The options of a choice are alike (a trauma, a card, a record), so the first one decides.
    case 'choice': {
      const [first] = change.options;
      return first === undefined ? 'investigators' : commandGroup(first);
    }
    case 'command':
      return commandGroup(change.command);
    case 'supplyShop':
      return 'investigators';
    default:
      return assertNever(change);
  }
}

function commandGroup(command: CampaignCommand): ChangeGroup {
  switch (command.type) {
    case 'RecordStory':
    case 'EndCampaign':
    case 'StartCampaign':
    case 'AdvanceScenario':
    case 'ReplayScenario':
    case 'PlayNextScenario':
    case 'CompleteInterlude':
    case 'AdjustCampaign':
      return 'notes';
    case 'AddChaosToken':
    case 'RemoveChaosToken':
      return 'chaosBag';
    case 'AwardXp':
    case 'SpendXp':
    case 'AddTrauma':
    case 'MarkKilled':
    case 'MarkInsane':
    case 'MarkDevoured':
    case 'EarnCard':
    case 'GainSupplies':
    case 'UseSupplies':
    case 'UseGroupSupplies':
    case 'ReplaceInvestigator':
    case 'LeaveCampaign':
    case 'JoinCampaign':
      return 'investigators';
    default:
      return assertNever(command);
  }
}

/**
 * A proposed campaign command in the players' words, with the names `log` gives its
 * investigators and the story words of the campaign (`CampaignEntry.storyKey`). A resolution
 * passes its game's copy of the log, an interlude the campaign's own.
 */
export function useDescribeCommand(
  log: CampaignLog | undefined,
  storyKey: string | undefined,
): (command: CampaignCommand) => string {
  const { t, i18n } = useTranslation();
  const nameOf = (code: InvestigatorCode): string =>
    (log && campaign.findInvestigator(log, code)?.name) ?? code;

  const story = (key: string, value: StoryValue): string => {
    const place = campaign.tableNotePlace(key);
    if (place !== undefined) {
      const sheet = tableNoteHeading(t, storyKey, place);
      const lines = value.kind === 'list' ? value.entries : [];
      return lines.length > 0
        ? t('campaignLog.tableNoteWords', { sheet, lines: lines.join('; ') })
        : t('campaignLog.tableNoteEmpty', { sheet });
    }
    const handWritten = campaign.handWrittenText(key);
    if (handWritten !== undefined) return handWrittenWords(t, handWritten, value);
    const record = `${storyKey}.${key}`;
    switch (value.kind) {
      case 'flag': {
        const words = flagNoteKey(`${storyKey}`, key, value.value);
        // The log page shows no note for this side of the flag, so neither does the dialog.
        return i18n.exists(words) ? t(words) : t('resolution.unwrittenRecord');
      }
      case 'list':
        return t('resolution.list', { heading: t(record), names: value.entries.join(', ') });
      case 'crossableList':
        return t('resolution.list', {
          heading: t(record),
          names: value.entries.map((entry) => entry.name).join(', '),
        });
      case 'count':
        return t('resolution.count', { heading: t(record), count: value.value });
      default:
        return assertNever(value);
    }
  };

  return (command) => {
    switch (command.type) {
      case 'RecordStory':
        return story(command.key, command.value);
      case 'AwardXp':
        return t('resolution.xp', { name: nameOf(command.code), count: command.amount });
      case 'AddTrauma':
        return t(`resolution.trauma.${command.kind}`, {
          name: nameOf(command.code),
          count: command.amount,
        });
      case 'MarkKilled':
        return t('resolution.killed', { name: nameOf(command.code) });
      case 'MarkInsane':
        return t('resolution.insane', { name: nameOf(command.code) });
      case 'MarkDevoured':
        return t('resolution.devoured', { name: nameOf(command.code) });
      case 'EarnCard':
        return t('resolution.earnCard', {
          name: nameOf(command.code),
          card: scenarioCardName(command.card),
        });
      case 'GainSupplies':
      case 'UseSupplies':
        return t(`resolution.${command.type === 'GainSupplies' ? 'gainSupplies' : 'useSupplies'}`, {
          name: nameOf(command.code),
          supply: t(`supplies.${command.supply}`),
          count: command.count,
        });
      case 'UseGroupSupplies':
        return command.uses
          .map(({ code, count }) =>
            t('resolution.useSupplies', {
              name: nameOf(code),
              supply: t(`supplies.${command.supply}`),
              count,
            }),
          )
          .join(', ');
      case 'AddChaosToken':
        return t('resolution.addToken', { token: t(`chaosToken.${command.token}`) });
      case 'RemoveChaosToken':
        return t('resolution.removeToken', { token: t(`chaosToken.${command.token}`) });
      case 'EndCampaign':
        return t(`resolution.campaignEnds.${command.result}`);
      case 'ReplayScenario':
        return t('resolution.replay');
      case 'PlayNextScenario': {
        const scenario = findScenario(command.scenarioId);
        return t('resolution.playNext', {
          scenario: scenario ? t(scenario.nameKey) : command.scenarioId,
        });
      }
      case 'StartCampaign':
      case 'SpendXp':
      case 'ReplaceInvestigator':
      case 'LeaveCampaign':
      case 'JoinCampaign':
      case 'AdvanceScenario':
      case 'CompleteInterlude':
      case 'AdjustCampaign':
        // Nothing proposes these; `applyResolution` and `applyInterlude` add their last step themselves.
        return t('resolution.otherChange');
      default:
        return assertNever(command);
    }
  };
}

/**
 * The heading of the sheet a table note is stuck on, from its place (`campaign.tableNotePlace`):
 * the campaign notes, the killed and insane investigators, or one of the campaign's own sheets.
 */
export function tableNoteHeading(
  t: TFunction,
  storyKey: string | undefined,
  place: string,
): string {
  if (place === 'notes') return t('campaignLog.notes');
  if (place === 'fallen') return t('campaignLog.fallen');
  return t(`${storyKey}.${place}`);
}

/** A line or tally the players wrote during the game (MH.7e), in their own words. */
function handWrittenWords(t: TFunction, text: string, value: StoryValue): string {
  switch (value.kind) {
    case 'count':
      return t('campaignLog.tally', { text, count: value.value });
    case 'flag':
      return value.value ? text : t('resolution.struckOut', { text });
    case 'list':
    case 'crossableList':
      return text;
    default:
      return assertNever(value);
  }
}
