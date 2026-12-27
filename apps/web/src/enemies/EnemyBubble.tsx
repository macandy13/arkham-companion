import { selfPlacedTokensOf } from '@arkham/carddata';
import {
  dealDamageTo,
  healEnemy,
  type CardCode,
  type CardTokens,
  type MapEnemyView,
} from '@arkham/engine';
import { useTranslation } from 'react-i18next';
import { usePlay } from '../screens/PlayContext';
import { useCardTexts } from '../catalog/cardTexts';
import { useUsualTokens } from '../catalog/table_profile';
import { TokenBubble } from '../tokens/TokenBubble';

/**
 * The token bubble a double tap on an enemy opens (M6.10, MH.1a), on the map or in a threat area,
 * titled with its name: its damage, dealt by rule (`dealDamageTo`, performed, which defeats it at
 * its health) and healed (`healEnemy`), and its doom, and any kind the scenario's cards place on
 * enemies (`useUsualTokens`: clues a card places on a Fanatic) and any kind its own text places on
 * itself (`selfPlacedTokensOf` over the catalog text of `code`: the resources on the Harbinger of
 * Valusia, which "Place 1 resource on it" names only as "it"), then any other token on it and the
 * others to place (`TokenBubble`).
 */
export function EnemyBubble({
  enemy,
  code,
  tokens,
  anchor,
  onClose,
}: {
  enemy: MapEnemyView;
  /** Its card code (`CardFaceView.code`), by which its own text is looked up in the catalog. */
  code: CardCode;
  tokens: CardTokens;
  anchor: Element;
  onClose: () => void;
}) {
  const { actions } = usePlay();
  const { t } = useTranslation();
  const text = useCardTexts(code)?.text;
  const onItself = text === undefined ? [] : selfPlacedTokensOf(text, enemy.name);
  const usual = useUsualTokens(['damage', 'doom', ...onItself], 'enemy');
  return (
    <TokenBubble
      card={enemy.id}
      title={enemy.name}
      tokens={tokens}
      usual={usual}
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
