import { useTranslation } from 'react-i18next';
import type { Rejection } from '@arkham/engine';
import { Notice } from './Notice';

/**
 * Says why the last action was refused (`OpenGame.rejection`) in the players' words. Codes the
 * screen cannot cause by a tap have no own text and fall back to a general one, so a new engine
 * rejection never shows a raw key. A `Notice` with OK.
 */
export function RejectionToast({
  rejection,
  onDismiss,
}: {
  rejection: Rejection;
  onDismiss: () => void;
}) {
  const { t } = useTranslation();

  return (
    <Notice
      role="alert"
      kicker={t('toast.label')}
      actions={[{ label: t('toast.dismiss'), onClick: onDismiss }]}
    >
      <p>{t(`rejections.${rejection.code}`, { defaultValue: t('toast.fallback') })}</p>
    </Notice>
  );
}
