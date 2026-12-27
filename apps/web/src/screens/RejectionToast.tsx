import { useTranslation } from 'react-i18next';
import type { BoardView, Rejection } from '@arkham/engine';
import { Notice } from './Notice';

/**
 * Says why the last action was refused (`OpenGame.rejection`) in the players' words. Codes the
 * screen cannot cause by a tap have no own text and fall back to a general one, so a new engine
 * rejection never shows a raw key. A refusal a card in play causes (a "cannot" such as Entombed's
 * "you cannot move") names that card, read from `board`, so the players know what to deal with.
 * A `Notice` with OK.
 */
export function RejectionToast({
  rejection,
  board,
  onDismiss,
}: {
  rejection: Rejection;
  board: BoardView;
  onDismiss: () => void;
}) {
  const { t } = useTranslation();
  const forbiddenBy = forbiddingCard(rejection);

  return (
    <Notice
      role="alert"
      kicker={t('toast.label')}
      actions={[{ label: t('toast.dismiss'), onClick: onDismiss }]}
    >
      <p>
        {forbiddenBy === undefined
          ? t(`rejections.${rejection.code}`, { defaultValue: t('toast.fallback') })
          : t('rejections.forbiddenBy', { card: board.cardFace(forbiddenBy).name })}
      </p>
    </Notice>
  );
}

/** The card a "cannot" refusal names (`restricted`, `restrictedFor`), if it names one. */
function forbiddingCard(rejection: Rejection) {
  return rejection.code === 'restricted' || rejection.code === 'restrictedFor'
    ? rejection.cardId
    : undefined;
}
