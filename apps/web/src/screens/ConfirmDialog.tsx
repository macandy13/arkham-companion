import { type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ModalDialog } from './ModalDialog';

interface ConfirmDialogProps {
  /** What the question belongs to, over its title: "Your games", "Game log", "Act". */
  readonly kicker: string;
  readonly title: string;
  readonly children: ReactNode;
  readonly confirmLabel: string;
  /** Confirming removes something for good, so the button is the red gem instead of the amber one. */
  readonly removes?: boolean;
  readonly onConfirm: () => void;
  readonly onCancel: () => void;
}

/**
 * Modal confirmation built on the native `<dialog>`, which brings focus trapping and Escape
 * handling for free (and is not `window.confirm`, which is unstyled and blocks the page). The
 * confirm button submits the dialog's form, which marks it as the dialog's primary (base.css).
 * A question about no card on the table (MI.5): the guide's frame with a kicker over its title,
 * centred on every screen, never a phone's bottom sheet like a card dialog.
 */
export function ConfirmDialog({
  kicker,
  title,
  children,
  confirmLabel,
  removes = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const { t } = useTranslation();

  return (
    <ModalDialog role="alertdialog" aria-labelledby="confirm-title" onCancel={onCancel}>
      <hgroup>
        <p>{kicker}</p>
        <h2 id="confirm-title">{title}</h2>
      </hgroup>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          onConfirm();
        }}
      >
        {children}
        <footer>
          <button type="button" onClick={onCancel}>
            {t('games.cancel')}
          </button>
          <button type="submit" data-danger={removes || undefined}>
            {confirmLabel}
          </button>
        </footer>
      </form>
    </ModalDialog>
  );
}
