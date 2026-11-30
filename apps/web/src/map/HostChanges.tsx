import { useTranslation } from 'react-i18next';
import type { CardValue, HostChange, LocationAction } from '@arkham/engine';
import '../catalog/card_text.css';
import { signed } from '../tokens/tokenValue';

/**
 * The symbol each changed value shows on a chip (`data-symbol`): the shroud's own glyph, and the
 * skill an enemy's fight or evade is tested against.
 */
const VALUE_SYMBOL = {
  shroud: 'shroud',
  fight: 'combat',
  evade: 'agility',
} as const satisfies Record<CardValue, string>;

/** The symbol of each action aimed at a location that a card can make cost more. */
const ACTION_SYMBOL = {
  enter: 'enter',
  leave: 'leave',
  investigate: 'intellect',
} as const satisfies Record<LocationAction, string>;

/**
 * What an attached card changes on its host (`CardFaceView.hostChanges`), one chip each in a
 * language-free icon set: the value's symbol and the signed change (shroud +2), or the actions'
 * symbols, the action symbol and the extra actions (investigate, action +1). Each chip is one
 * picture named in words for screen readers, so its glyphs stay out of the reading.
 */
export function HostChanges({ changes }: { changes: readonly HostChange[] | undefined }) {
  const { t, i18n } = useTranslation();
  if (!changes) return null;
  const listOf = new Intl.ListFormat(i18n.language, { type: 'conjunction' });
  return (
    <span data-part="chips">
      {changes.map((change) => {
        switch (change.kind) {
          case 'value':
            return (
              <span
                key={`value-${change.value}`}
                role="img"
                aria-label={t('attached.changes.value', {
                  value: t(`attached.changes.values.${change.value}`),
                  by: signed(change.by),
                })}
              >
                <span data-symbol={VALUE_SYMBOL[change.value]} />
                {signed(change.by)}
              </span>
            );
          case 'actionCost':
            return (
              <span
                key={`cost-${change.actions.join('-')}`}
                role="img"
                aria-label={t('attached.changes.actionCost', {
                  actions: listOf.format(
                    change.actions.map((action) => t(`attached.changes.actions.${action}`)),
                  ),
                  count: change.by,
                })}
              >
                {change.actions.map((action) => (
                  <span key={action} data-symbol={ACTION_SYMBOL[action]} />
                ))}
                <span data-symbol="action" />
                {signed(change.by)}
              </span>
            );
        }
      })}
    </span>
  );
}
