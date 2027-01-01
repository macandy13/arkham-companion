import type { KeyboardEvent, MouseEvent } from 'react';
import { useTranslation } from 'react-i18next';
import type { CardFaceView } from '@arkham/engine';
import { ASSET_AVATAR, PORTRAIT_SCAN } from '../catalog/cardArt';
import { useCountChange } from '../screens/countChange';
import { Badge } from './EnemyToken';
import { CONTENT, damageBadgeCentre, type Point } from './mapLayout';
import { TokenPicture } from './TokenPicture';

/**
 * A story asset lying at a location (`BoardView.cardsLyingAt`: a Bystander such as Maria DeSilva
 * at the Curiositie Shoppe) as a round token with its initial and its figure from its card's
 * picture over it once loaded (`TokenPicture`, `ASSET_AVATAR`), centred on `centre` like an enemy
 * token but ringed in the asset colour (`data-story-card`), since the players see such a person
 * as a figure at the location rather than a card tucked under it. A badge on its rim counts the
 * `clues` on it (a Bystander's Parley places them). A tap opens the card (`onOpen`) at once,
 * without the tile's wait for a second tap, like a vehicle's plate; its accessible name says the
 * clues too.
 */
export function StoryAssetToken({
  card,
  clues,
  centre,
  onOpen,
}: {
  card: CardFaceView;
  clues: number;
  centre: Point;
  onOpen?: () => void;
}) {
  const { t } = useTranslation();
  const clueChange = useCountChange(clues);
  const label = clues > 0 ? `${card.name}, ${t('terms.clueCount', { count: clues })}` : card.name;
  const onKeyDown = (event: KeyboardEvent<SVGGElement>) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    onOpen?.();
  };
  const onClick = (event: MouseEvent<SVGGElement>) => {
    event.stopPropagation();
    onOpen?.();
  };
  return (
    <>
      <g
        data-story-card={card.id}
        {...(onOpen ? { role: 'button', tabIndex: 0, onKeyDown, onClick } : { role: 'img' })}
        aria-label={label}
      >
        <circle cx={centre.x} cy={centre.y} r={CONTENT.pawnRadius} />
        <text x={centre.x} y={centre.y}>
          {card.name.charAt(0)}
        </text>
        <TokenPicture
          image={card.image}
          area={ASSET_AVATAR}
          scan={PORTRAIT_SCAN}
          centre={centre}
          radius={CONTENT.pawnRadius}
        />
      </g>
      {clues > 0 && (
        <Badge kind="clue" value={clues} change={clueChange} centre={damageBadgeCentre(centre)} />
      )}
    </>
  );
}
