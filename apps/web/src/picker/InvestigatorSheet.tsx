import type { InvestigatorDef } from '@arkham/carddata';
import { cardImagePath, cardName, SKILL_NAMES } from '@arkham/engine';
import { useTranslation } from 'react-i18next';
import type { ShownCard } from '../catalog/cardFace';
import { cardParagraphs } from '../catalog/cardText';
import { CardDialog } from '../screens/CardDialog';

interface InvestigatorSheetProps {
  readonly investigator: InvestigatorDef;
  /** The same investigator in the other chapter, when the catalog lists it. */
  readonly otherChapter?: InvestigatorDef;
  /** Seat the investigator already holds (1-based), if any. */
  readonly seatNumber?: number;
  readonly seatsFull: boolean;
  readonly onSelect: () => void;
  /** Moves the picked investigator to the first seat, the lead investigator's. */
  readonly onMakeLead: () => void;
  readonly onRemove: () => void;
  readonly onShowOtherChapter: () => void;
  readonly onClose: () => void;
}

/**
 * Detail sheet over the picker, a card dialog (`CardDialog`, MI.6a) like every card in the game:
 * the investigator's card over the page (it is printed sideways; a tap opens it whole and turns it
 * to its back), the class and chapter as the kicker, health and sanity, the skills, the card's
 * traits and ability text as a notebook page (ArkhamDB markup, its symbols as icons; readable when
 * the pictures don't load), and the actions in the page's foot: Select, the brass primary, or
 * for a picked investigator their seat with the actions to make them lead or remove them. The
 * dialog stays open while it turns to the other chapter's version.
 */
export function InvestigatorSheet({
  investigator,
  otherChapter,
  seatNumber,
  seatsFull,
  onSelect,
  onMakeLead,
  onRemove,
  onShowOtherChapter,
  onClose,
}: InvestigatorSheetProps) {
  const { t } = useTranslation();
  const kicker = t('picker.sheetKicker', {
    faction: t(`picker.faction.${investigator.factionCode}`),
    n: investigator.chapter,
  });

  return (
    <CardDialog
      name="investigator"
      card={investigatorCard(investigator)}
      kicker={kicker}
      title={investigator.name}
      subtitle={investigator.subname}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClose={onClose}
    >
      <dl>
        <div>
          <dt>{t('picker.health')}</dt>
          <dd>{investigator.health}</dd>
        </div>
        <div>
          <dt>{t('picker.sanity')}</dt>
          <dd>{investigator.sanity}</dd>
        </div>
        {SKILL_NAMES.map((skill) => (
          <div key={skill}>
            <dt>{t(`skill.${skill}`)}</dt>
            <dd>{investigator.skills[skill]}</dd>
          </div>
        ))}
      </dl>
      {(investigator.traits || investigator.text) && (
        <section aria-label={t('picker.cardText')} data-page="">
          {investigator.traits && <p data-traits="">{investigator.traits}</p>}
          {investigator.text && cardParagraphs(investigator.text)}
        </section>
      )}
      <footer>
        {seatNumber !== undefined && (
          <p>{t(seatNumber === 1 ? 'picker.lead' : 'picker.seated', { n: seatNumber })}</p>
        )}
        {otherChapter && (
          <button type="button" onClick={onShowOtherChapter}>
            {t('picker.otherChapter', { n: otherChapter.chapter })}
          </button>
        )}
        {seatNumber === undefined ? (
          <button type="button" data-primary disabled={seatsFull} onClick={onSelect}>
            {t('picker.select')}
          </button>
        ) : (
          <>
            {seatNumber > 1 && (
              <button type="button" onClick={onMakeLead}>
                {t('picker.makeLead')}
              </button>
            )}
            <button type="button" onClick={onRemove}>
              {t('picker.remove')}
            </button>
          </>
        )}
      </footer>
    </CardDialog>
  );
}

/** The investigator's card as the card dialog shows it: its pictures, both sides in the zoom. */
function investigatorCard(investigator: InvestigatorDef): ShownCard {
  return {
    code: investigator.code,
    name: cardName(investigator.name),
    type: 'investigator',
    traits: [],
    ...(investigator.imageSrc === undefined ? {} : { image: cardImagePath(investigator.imageSrc) }),
    ...(investigator.backImageSrc === undefined
      ? {}
      : { backImage: cardImagePath(investigator.backImageSrc) }),
  };
}
