import { useTranslation } from 'react-i18next';
import {
  campaign,
  type CampaignCommand,
  type CampaignInvestigator,
  type InvestigatorTotals,
  type SupplyId,
} from '@arkham/engine';
import { assertNever } from '@arkham/util';
import { CounterBubble, type BubbleCount } from '../screens/CounterBubble';

/**
 * A field of an investigator's column on the log page whose counts the players correct by hand:
 * the experience (earned and spent), one kind of trauma, or the supplies they carry.
 */
export type ColumnField = 'xp' | 'physical' | 'mental' | 'supplies';

/**
 * The − / + bubble of one field of `member`'s column on the log page (MF.9c), the board's
 * `CounterBubble`, so a column changes like health or sanity at the table: experience earned and
 * spent (never more spent than earned), physical or mental trauma, or a count per supply of the
 * campaign (`supplies`). A living member's trauma stops at their health or sanity, which kills them
 * or drives them insane; a fallen member's has no limit. Each tap hands `onCorrect` the commands
 * of one step (`campaign.correctionCommands`), which the page writes as one undo step; `busy`
 * holds the buttons while it does.
 */
export function ColumnBubble({
  member,
  field,
  supplies,
  anchor,
  busy,
  onCorrect,
  onClose,
}: {
  readonly member: CampaignInvestigator;
  readonly field: ColumnField;
  /** The campaign's supplies (`CampaignLogLayout.supplies`). */
  readonly supplies: readonly SupplyId[];
  readonly anchor: Element;
  readonly busy: boolean;
  readonly onCorrect: (commands: readonly CampaignCommand[]) => void;
  readonly onClose: () => void;
}) {
  const { t } = useTranslation();
  const totals: InvestigatorTotals = {
    xpEarned: member.xpEarned,
    xpSpent: member.xpSpent,
    physicalTrauma: member.physicalTrauma,
    mentalTrauma: member.mentalTrauma,
    supplies: {},
  };
  const step = (wanted: Partial<InvestigatorTotals>) =>
    onCorrect(campaign.correctionCommands(member, { ...totals, ...wanted }));
  const count = (
    label: string,
    value: number,
    { min = 0, max }: { min?: number; max?: number },
    onStep: (next: number) => void,
  ): BubbleCount => ({
    label,
    value: String(value),
    lower: { label: t('header.lowerCounter', { name: label }), disabled: busy || value <= min },
    raise: {
      label: t('header.raiseCounter', { name: label }),
      disabled: busy || (max !== undefined && value >= max),
    },
    onStep: (delta) => onStep(value + delta),
  });
  // A living member's trauma stops at the limit that ends them; a fallen one's has none.
  const traumaLimit = (limit: number) => (member.fate === 'alive' ? limit : undefined);
  const counts = (): BubbleCount[] => {
    switch (field) {
      case 'xp':
        return [
          count(t('adjustLog.xpEarned'), member.xpEarned, { min: member.xpSpent }, (xpEarned) =>
            step({ xpEarned }),
          ),
          count(t('adjustLog.xpSpent'), member.xpSpent, { max: member.xpEarned }, (xpSpent) =>
            step({ xpSpent }),
          ),
        ];
      case 'physical':
        return [
          count(
            t('adjustLog.physical'),
            member.physicalTrauma,
            { max: traumaLimit(member.health) },
            (physicalTrauma) => step({ physicalTrauma }),
          ),
        ];
      case 'mental':
        return [
          count(
            t('adjustLog.mental'),
            member.mentalTrauma,
            { max: traumaLimit(member.sanity) },
            (mentalTrauma) => step({ mentalTrauma }),
          ),
        ];
      case 'supplies':
        return supplies.map((supply) =>
          count(t(`supplies.${supply}`), campaign.suppliesOf(member, supply), {}, (next) =>
            step({ supplies: { [supply]: next } }),
          ),
        );
      default:
        return assertNever(field);
    }
  };
  return (
    <CounterBubble
      anchor={anchor}
      title={t('adjustLog.title', { name: member.name, field: t(`adjustLog.${field}`) })}
      counts={counts()}
      onClose={onClose}
    />
  );
}
