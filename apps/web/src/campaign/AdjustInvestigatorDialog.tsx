import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  campaign,
  type CampaignCommand,
  type CampaignInvestigator,
  type InvestigatorTotals,
  type SupplyId,
} from '@arkham/engine';
import { Stepper } from '../investigators/TestCalculation';
import { ModalDialog } from '../screens/ModalDialog';
import './campaign_dialogs.css';

/**
 * The log page's Adjust dialog for one team member (MF.9a): the players bring their column in line
 * with the table, for XP spent on deck upgrades, XP or trauma a card or a misread resolution
 * changed, or a supply a card used up or gave. Each number is an − / + `Stepper` starting at what
 * the log holds: earned and spent XP (never more spent than earned), physical and mental trauma,
 * and, for a living member of a campaign with `supplies`, each of them. Trauma that reaches a
 * living member's health or sanity kills them or drives them insane (`AddTrauma`), so the stepper
 * says so; a fallen member's trauma has no limit. Done hands the commands that get there
 * (`campaign.correctionCommands`) to `onDone`, which writes them as one step; `failed` says the
 * log refused the last ones, so it is unchanged.
 */
export function AdjustInvestigatorDialog({
  member,
  supplies,
  busy,
  failed,
  onDone,
  onCancel,
}: {
  readonly member: CampaignInvestigator;
  /** The campaign's supplies (`CampaignLogLayout.supplies`); none for a campaign without them. */
  readonly supplies: readonly SupplyId[];
  readonly busy: boolean;
  readonly failed: boolean;
  readonly onDone: (commands: readonly CampaignCommand[]) => void;
  readonly onCancel: () => void;
}) {
  const { t } = useTranslation();
  const [wanted, setWanted] = useState<InvestigatorTotals>(() => ({
    xpEarned: member.xpEarned,
    xpSpent: member.xpSpent,
    physicalTrauma: member.physicalTrauma,
    mentalTrauma: member.mentalTrauma,
    supplies: Object.fromEntries(
      supplies.map((supply) => [supply, campaign.suppliesOf(member, supply)]),
    ),
  }));
  const alive = member.fate === 'alive';
  const commands = campaign.correctionCommands(member, wanted);
  const change = (next: Partial<InvestigatorTotals>) => setWanted({ ...wanted, ...next });
  // A living member's trauma stops at the limit that ends them; a fallen one's has none.
  const traumaLimit = (limit: number) => (alive ? limit : undefined);
  const fateAt = (count: number, limit: number, fate: 'killed' | 'insane') =>
    alive && count >= limit ? t(`campaignLog.fate.${fate}`) : undefined;

  return (
    <ModalDialog
      id="adjust-investigator"
      aria-labelledby="adjust-investigator-title"
      onCancel={onCancel}
    >
      <hgroup>
        <p>{t('adjustLog.kicker')}</p>
        <h2 id="adjust-investigator-title">{member.name}</h2>
      </hgroup>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          onDone(commands);
        }}
      >
        <Stepper
          label={t('adjustLog.xpEarned')}
          value={wanted.xpEarned}
          shown={String(wanted.xpEarned)}
          min={wanted.xpSpent}
          onChange={(xpEarned) => change({ xpEarned })}
        />
        <Stepper
          label={t('adjustLog.xpSpent')}
          value={wanted.xpSpent}
          shown={String(wanted.xpSpent)}
          min={0}
          max={wanted.xpEarned}
          onChange={(xpSpent) => change({ xpSpent })}
        />
        <Stepper
          label={t('adjustLog.physical')}
          hint={fateAt(wanted.physicalTrauma, member.health, 'killed')}
          value={wanted.physicalTrauma}
          shown={String(wanted.physicalTrauma)}
          min={0}
          max={traumaLimit(member.health)}
          onChange={(physicalTrauma) => change({ physicalTrauma })}
        />
        <Stepper
          label={t('adjustLog.mental')}
          hint={fateAt(wanted.mentalTrauma, member.sanity, 'insane')}
          value={wanted.mentalTrauma}
          shown={String(wanted.mentalTrauma)}
          min={0}
          max={traumaLimit(member.sanity)}
          onChange={(mentalTrauma) => change({ mentalTrauma })}
        />
        {alive && supplies.length > 0 && (
          <fieldset>
            <legend>{t('adjustLog.supplies')}</legend>
            {supplies.map((supply) => {
              const count = wanted.supplies[supply] ?? 0;
              return (
                <Stepper
                  key={supply}
                  label={t(`supplies.${supply}`)}
                  value={count}
                  shown={String(count)}
                  min={0}
                  onChange={(next) => change({ supplies: { ...wanted.supplies, [supply]: next } })}
                />
              );
            })}
          </fieldset>
        )}
        {failed && <p role="alert">{t('adjustLog.failed')}</p>}
        <footer>
          <button type="button" onClick={onCancel}>
            {t('adjustLog.cancel')}
          </button>
          <button type="submit" disabled={busy || commands.length === 0}>
            {t('adjustLog.done')}
          </button>
        </footer>
      </form>
    </ModalDialog>
  );
}
