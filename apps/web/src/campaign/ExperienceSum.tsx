import { useTranslation } from 'react-i18next';
import { sum } from '@arkham/util';
import type { ProposedChange, VictoryPointCard } from '@arkham/engine';
import { scenarioCardName } from '../scenarios/scenarioCatalog';

/**
 * How a resolution's experience adds up, as the end-of-scenario summary shows it: the cards of the
 * victory display with their points (`victory`, absent when the resolution doesn't count them),
 * the resolution's printed bonus, one for each card it counts (`perCard`) and the total.
 */
export interface ExperienceSumParts {
  readonly victory?: readonly VictoryPointCard[];
  readonly printed: number;
  readonly perCard: number;
  readonly total: number;
}

/**
 * The sum behind the experience `changes` award: the first `AwardXp` that says where it came from
 * (`XpEarnedFrom`, the one each investigator gets for the victory display), else the first one,
 * which only prints its amount. Undefined when the resolution awards no experience. An award
 * without a source is all printed, so it sums to itself.
 */
export function experienceSum(changes: readonly ProposedChange[]): ExperienceSumParts | undefined {
  const awards = changes.flatMap((change) =>
    change.kind === 'command' && change.command.type === 'AwardXp' ? [change.command] : [],
  );
  const award = awards.find((each) => each.from !== undefined) ?? awards[0];
  if (award === undefined) return undefined;
  const { from } = award;
  if (from === undefined) return { printed: award.amount, perCard: 0, total: award.amount };
  return {
    // A step that counts only cards elsewhere (`perCardIn`) has no victory display to show.
    ...((from.victory.length > 0 || from.perCard === 0) && { victory: from.victory }),
    printed: from.printed,
    perCard: from.perCard,
    total: award.amount,
  };
}

/**
 * The summary of the victory point calculation at the end of a scenario (the resolution dialog's
 * "Into the campaign log" step): each card in the victory display with its points, their total,
 * the resolution's bonus and the experience each investigator earns from it, as a table of
 * numbers to add up like the players do on paper. Renders nothing for a resolution that awards no
 * experience.
 */
export function ExperienceSum({
  changes,
  idPrefix,
}: {
  readonly changes: readonly ProposedChange[];
  /** Keeps the heading's id apart from another dialog's. */
  readonly idPrefix: string;
}) {
  const { t } = useTranslation();
  const parts = experienceSum(changes);
  if (parts === undefined) return null;
  const { victory, printed, perCard, total } = parts;
  const headingId = `${idPrefix}-experience`;
  return (
    <section aria-labelledby={headingId}>
      <h3 id={headingId}>{t('resolution.sum.heading')}</h3>
      <table aria-labelledby={headingId}>
        {victory !== undefined && (
          <tbody>
            {victory.length === 0 && (
              <tr>
                <th scope="row">{t('resolution.sum.emptyDisplay')}</th>
                <td>0</td>
              </tr>
            )}
            {victory.map(({ card, points }, index) => (
              <tr key={`${card}-${index}`}>
                <th scope="row">{scenarioCardName(card)}</th>
                <td>{points}</td>
              </tr>
            ))}
          </tbody>
        )}
        <tfoot>
          {victory !== undefined && (
            <tr>
              <th scope="row">{t('resolution.sum.victory')}</th>
              <td>{sum(victory.map(({ points }) => points))}</td>
            </tr>
          )}
          {printed > 0 && (
            <tr>
              <th scope="row">{t('resolution.sum.printed')}</th>
              <td>{t('resolution.sum.plus', { count: printed })}</td>
            </tr>
          )}
          {perCard > 0 && (
            <tr>
              <th scope="row">{t('resolution.sum.perCard')}</th>
              <td>{t('resolution.sum.plus', { count: perCard })}</td>
            </tr>
          )}
          <tr>
            <th scope="row">{t('resolution.sum.total')}</th>
            <td>{total}</td>
          </tr>
        </tfoot>
      </table>
    </section>
  );
}
