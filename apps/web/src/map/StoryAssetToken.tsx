import type { KeyboardEvent, MouseEvent } from 'react';
import { useTranslation } from 'react-i18next';
import type { CardFaceView, CardTokens } from '@arkham/engine';
import { ASSET_AVATAR, PORTRAIT_SCAN } from '../catalog/cardArt';
import { useCountChange } from '../screens/countChange';
import { heldTokens } from '../tokens/GameToken';
import { Badge } from './EnemyToken';
import { CONTENT, otherBadgeCentre, type Point } from './mapLayout';
import { TokenPicture } from './TokenPicture';

/**
 * A story asset lying at a location (`BoardView.cardsLyingAt`: a Bystander such as Maria DeSilva
 * at the Curiositie Shoppe) as a round token with its initial and its figure from its card's
 * picture over it once loaded (`TokenPicture`, `ASSET_AVATAR`), centred on `centre` like an enemy
 * token but ringed in the asset colour (`data-story-card`), since the players see such a person
 * as a figure at the location rather than a card tucked under it. A badge in a free corner of its
 * rim counts each kind of token on it (`tokens`, `BoardView.tokensOn`: the clues a Bystander's
 * Parley places, pulsing as it changes), which its accessible name says too. Each tap reports itself (`onTap`, with the
 * token and the event's time), so the map can tell a single tap (the card) from a double one (the
 * token bubble) as it does for enemies; Enter or Space counts as a tap. Without `onTap` it is no
 * button.
 */
export function StoryAssetToken({
  card,
  tokens,
  centre,
  onTap,
}: {
  card: CardFaceView;
  tokens: CardTokens;
  centre: Point;
  onTap?: (token: Element, timeStamp: number) => void;
}) {
  const { t } = useTranslation();
  const held = heldTokens(tokens);
  // Clues are the count players watch rise as a Parley succeeds, so only their badge pulses.
  const clueChange = useCountChange(tokens.clue ?? 0);
  const label = [
    card.name,
    ...held.map(([kind, count]) => t(`tokens.${kind}.count`, { count })),
  ].join(', ');
  const onKeyDown = (event: KeyboardEvent<SVGGElement>) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    onTap?.(event.currentTarget, event.timeStamp);
  };
  const onClick = (event: MouseEvent<SVGGElement>) => {
    event.stopPropagation();
    onTap?.(event.currentTarget, event.timeStamp);
  };
  return (
    <>
      <g
        data-story-card={card.id}
        {...(onTap ? { role: 'button', tabIndex: 0, onKeyDown, onClick } : { role: 'img' })}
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
      {held.map(([kind, count], i) => (
        <Badge
          key={kind}
          kind={kind}
          value={count}
          change={kind === 'clue' ? clueChange : undefined}
          centre={otherBadgeCentre(centre, i)}
        />
      ))}
    </>
  );
}
