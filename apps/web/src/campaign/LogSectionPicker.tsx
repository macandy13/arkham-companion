import { useTranslation } from 'react-i18next';
import type { LogSection, LogSheet } from '@arkham/engine';

/**
 * Where the players' own entry goes in the campaign log (`LogSection`): a select of the campaign
 * notes, first, then the campaign's own sheets by their headings (`<storyKey>.<record>`). The log
 * page's note line uses it; the game log's Write line (PR 2557's follow-up) is to reuse it, so both
 * write into the same places (`campaign.sectionEntry` turns the words into the record to write).
 */
export function LogSectionPicker({
  sheets,
  storyKey,
  section,
  onSection,
}: {
  /** `CampaignLogLayout.sheets` of the campaign. */
  readonly sheets: readonly LogSheet[];
  /** `CampaignEntry.storyKey`, which names the sheets. */
  readonly storyKey: string;
  readonly section: LogSection;
  readonly onSection: (section: LogSection) => void;
}) {
  const { t } = useTranslation();
  const notes = 'notes';
  return (
    <select
      aria-label={t('campaignLog.writeIn')}
      value={section.kind === 'notes' ? notes : section.record}
      onChange={(event) => {
        const picked = sheets.find((sheet) => sheet.record === event.currentTarget.value);
        onSection(picked ?? { kind: 'notes' });
      }}
    >
      <option value={notes}>{t('campaignLog.notes')}</option>
      {sheets.map((sheet) => (
        <option key={sheet.record} value={sheet.record}>
          {t(`${storyKey}.${sheet.record}`)}
        </option>
      ))}
    </select>
  );
}
