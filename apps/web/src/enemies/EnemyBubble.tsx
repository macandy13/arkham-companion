import { dealDamageTo, healEnemy, type CardTokens, type MapEnemyView } from '@arkham/engine';
import { useTranslation } from 'react-i18next';
import { usePlay } from '../screens/PlayContext';
import { TokenBubble } from '../tokens/TokenBubble';

/**
 * The token bubble a double tap on an enemy opens (M6.10, MH.1a), on the map or in a threat area,
 * titled with its name: its damage, dealt by rule (`dealDamageTo`, performed, which defeats it at
 * its health) and healed (`healEnemy`), and its doom, then any other token on it (clues a card
 * places on a Fanatic) and the others to place (`TokenBubble`).
 */
export function EnemyBubble({
  enemy,
  tokens,
  anchor,
  onClose,
}: {
  enemy: MapEnemyView;
  tokens: CardTokens;
  anchor: Element;
  onClose: () => void;
}) {
  const { actions } = usePlay();
  const { t } = useTranslation();
  return (
    <TokenBubble
      card={enemy.id}
      title={enemy.name}
      tokens={tokens}
      usual={['damage', 'doom']}
      steps={{
        damage: {
          lower: t('enemy.heal'),
          raise: t('enemy.damage'),
          onStep: (delta) =>
            void actions.perform(delta < 0 ? healEnemy(enemy.id, 1) : dealDamageTo(enemy.id, 1)),
        },
      }}
      anchor={anchor}
      onClose={onClose}
    />
  );
}
