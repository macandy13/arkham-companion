import { useEffect, useRef, type ComponentProps } from 'react';

/**
 * The shell of every modal dialog that is not a card dialog (`CardDialog`): a native `<dialog>`
 * opened modal as it mounts, which brings focus trapping, the backdrop and Escape. Escape calls
 * `onCancel` and leaves closing to the caller, who unmounts the dialog (or keeps it, as the
 * resolution's "Not yet" decides), so the screen's state, not the browser, says what is open. It
 * also stops `cancel` from reaching the dialogs around it, since React passes it on to them: Escape
 * in a dialog opened from another closes only the top one.
 */
export function ModalDialog({
  onCancel,
  children,
  ...dialog
}: Omit<ComponentProps<'dialog'>, 'ref' | 'open' | 'onCancel'> & {
  /** Escape: what the dialog's own Cancel, Close or Not yet does. */
  onCancel: () => void;
}) {
  const element = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const current = element.current;
    if (!current) return;
    if (!current.open) current.showModal();
  }, []);
  return (
    <dialog
      ref={element}
      {...dialog}
      onCancel={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onCancel();
      }}
    >
      {children}
    </dialog>
  );
}
