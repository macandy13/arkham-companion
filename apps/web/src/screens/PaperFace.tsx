import { useTranslation } from 'react-i18next';
import { ACT_ART, AGENDA_ART, LANDSCAPE_SCAN } from '../catalog/cardArt';
import { ArtWindow } from '../catalog/cardFace';
import type { CardPicture } from '../catalog/cardImages';
import './header_papers.css';

/** The clipping's photograph, in the units of its own drawing: upright, as the art's halves are. */
const PHOTO = { x: 0, y: 0, width: 88, height: 84 };

/**
 * What the header's agenda or act is printed on: the agenda a clipping from the town's newspaper
 * with the card's art as its photograph (`picture`, once loaded), the act a telegram, each headed
 * with the paper's name and what the card is (`label`). The card's name, count and buttons lie on
 * it (`HeaderCard`). Decoration only: the header's place names the card for assistive technology.
 */
export function PaperFace({
  kind,
  picture,
  label,
}: {
  kind: 'agenda' | 'act';
  picture: CardPicture | undefined;
  label: string;
}) {
  const { t } = useTranslation();
  return (
    <>
      <p aria-hidden="true" data-part="masthead">
        <span>{t(`header.papers.${kind}`)}</span>
        <span>{label}</span>
      </p>
      <svg
        aria-hidden="true"
        data-part="photo"
        viewBox={`0 0 ${PHOTO.width} ${PHOTO.height}`}
        preserveAspectRatio="xMidYMid slice"
      >
        {picture && (
          <ArtWindow
            picture={picture}
            area={kind === 'act' ? ACT_ART : AGENDA_ART}
            scan={LANDSCAPE_SCAN}
            box={PHOTO}
          />
        )}
      </svg>
    </>
  );
}
