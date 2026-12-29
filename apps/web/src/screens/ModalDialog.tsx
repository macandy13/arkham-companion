import { useEffect, useRef, type ComponentProps, type KeyboardEvent } from 'react';

/**
 * The shell of every modal dialog that is not a card dialog (`CardDialog`): a native `<dialog>`
 * opened modal as it mounts, which brings focus trapping, the backdrop and Escape. Escape calls
 * `onCancel` and leaves closing to the caller, who unmounts the dialog (or keeps it, as the
 * resolution's "Not yet" decides), so the screen's state, not the browser, says what is open. It
 * also stops `cancel` from reaching the dialogs around it, since React passes it on to them: Escape
 * in a dialog opened from another closes only the top one. A small page that leaves the board
 * free (`modal` false, MO.8) opens as a plain dialog instead, which keeps the board in reach, hears
 * Escape while the focus is in it, and can change between the two while it stays open.
 */
export function ModalDialog({
  onCancel,
  modal = true,
  children,
  ...dialog
}: Omit<ComponentProps<'dialog'>, 'ref' | 'open' | 'onCancel'> & {
  /** Escape: what the dialog's own Cancel, Close or Not yet does. */
  onCancel: () => void;
  /** False for a page that leaves the board free (`Settings.smallPages`). */
  modal?: boolean;
}) {
  const element = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const current = element.current;
    if (!current) return;
    if (current.open) current.close();
    if (modal) current.showModal();
    else current.show();
  }, [modal]);
  return (
    <dialog
      ref={element}
      {...dialog}
      {...(!modal && {
        'data-free': true,
        // The browser sends `cancel` on Escape to a modal dialog only, so a free page hears the key
        // itself, while the focus is in it.
        onKeyDown: (event: KeyboardEvent<HTMLDialogElement>) => {
          if (event.key !== 'Escape') return;
          event.stopPropagation();
          onCancel();
        },
      })}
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
