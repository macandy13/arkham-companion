import type { PlayerCardCommand } from '@arkham/engine';
import { assertNever } from '@arkham/util';
import { useTranslation } from 'react-i18next';
import type { SkippedEffect } from '../state/gameSession';
import { Notice } from './Notice';

/**
 * Tells the players which card effects of the last action they resolve by hand
 * (`OpenGame.skippedEffects`): those skipped because a card they name is not in the game exactly
 * once, and steps on an investigator's own deck. A skipped effect without its own text falls back
 * to a general one, so a new ability command never shows a raw key.
 */
export function SkippedEffectsNotice({
  skipped,
  onDismiss,
}: {
  skipped: readonly SkippedEffect[];
  onDismiss: () => void;
}) {
  const { t } = useTranslation();

  const describe = (effect: SkippedEffect): string => {
    if (effect.kind === 'missingCard')
      return t('skipped.effect', {
        card: effect.card,
        effect: t(`skipped.effects.${effect.effect}`, { defaultValue: t('skipped.anEffect') }),
        missing: effect.missing.join(', '),
      });
    const what = describeCommand(effect.command);
    if (effect.card === undefined)
      return t('skipped.deferred.step', { investigator: effect.investigator, what });
    return t('skipped.deferred.cardStep', {
      card: effect.card,
      investigator: effect.investigator,
      what,
    });
  };

  const describeCommand = (command: PlayerCardCommand): string => {
    switch (command.type) {
      case 'DrawCards':
        return t('skipped.deferred.draw', { count: command.amount });
      case 'DiscardFromHand':
        return t(
          command.atRandom ? 'skipped.deferred.discardAtRandom' : 'skipped.deferred.discard',
          {
            count: command.amount,
          },
        );
      case 'DiscardAsset':
        return t('skipped.deferred.discardAsset');
      case 'HealAsset':
        return t(
          command.stat === 'damage'
            ? 'skipped.deferred.healAssetDamage'
            : 'skipped.deferred.healAssetHorror',
          { amount: command.amount, trait: command.trait },
        );
      case 'ReadCodexEntry':
        return t('skipped.deferred.codex', { entry: command.entry });
      case 'SearchDeck':
        return t(
          command.play === true
            ? 'skipped.deferred.searchAndPlay'
            : command.top === undefined
              ? 'skipped.deferred.search'
              : 'skipped.deferred.searchTop',
          { traits: command.traits.join(t('skipped.deferred.or')), top: command.top },
        );
      case 'PlayCard':
        return t('skipped.deferred.play');
      default:
        return assertNever(command);
    }
  };

  return (
    <Notice
      kicker={t('skipped.label')}
      actions={[{ label: t('notice.dismiss'), onClick: onDismiss }]}
    >
      <ul>
        {skipped.map((effect, index) => (
          // The same effect can be skipped twice in one step, so the position keeps the keys apart.
          <li key={index}>{describe(effect)}</li>
        ))}
      </ul>
    </Notice>
  );
}
