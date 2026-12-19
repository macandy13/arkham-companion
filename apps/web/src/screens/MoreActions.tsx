import { useState, type MouseEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { PaperBubble } from './PaperBubble';
import './menu_bubble.css';

/**
 * The rarer pills of an action row behind one ⋮ More pill (MI.10): a tap opens
 * them on a sheet of paper floating from it (`PaperBubble`, kind `tray`, like an action's ways
 * behind a `SplitAction`'s ⋮), the same pills with the icons and captions they have in the row, so the row keeps
 * only what the players use every turn. It closes once a pill there is used, a press elsewhere or
 * Escape, but stays open under a dialog a pill opens (`aria-haspopup`, Remind's); a pill's own ⋮ opens its menu over the tray, which stays open under it until a way is
 * picked. Nothing when there is nothing rare to offer.
 */
export function MoreActions({
  title,
  disabled,
  children,
}: {
  /** Names the pill and the tray ("More ways to adjust Ghoul Priest"). */
  title: string;
  disabled: boolean;
  /** The rare pills; nothing (`false`, `null`, an empty list) leaves the More pill out. */
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const [anchor, setAnchor] = useState<HTMLButtonElement>();
  const close = () => setAnchor(undefined);
  if (!hasContent(children)) return null;
  return (
    <>
      <button
        type="button"
        data-icon="more"
        aria-label={title}
        aria-expanded={anchor !== undefined}
        disabled={disabled}
        onClick={(event) => setAnchor(anchor === undefined ? event.currentTarget : undefined)}
      >
        {t('cardActions.more')}
      </button>
      {anchor !== undefined && (
        <PaperBubble anchor={anchor} title={title} kind="tray" side="below" onClose={close}>
          {/* A press on a pill that does something closes the tray; one that opens a menu or a dialog
              doesn't, as closing would unmount what it opened (Remind's dialog lives in its pill), and
              neither do the buttons of a dialog opened on the tray, whose form would leave the page before it is sent. */}
          <div>
            <section
              onClick={(event: MouseEvent<HTMLElement>) => {
                const pressed = (event.target as Element).closest('button');
                const inDialog = pressed?.closest('dialog');
                if (
                  pressed &&
                  !pressed.hasAttribute('aria-expanded') &&
                  !pressed.hasAttribute('aria-haspopup') &&
                  !(inDialog && event.currentTarget.contains(inDialog))
                )
                  close();
              }}
            >
              {children}
            </section>
          </div>
        </PaperBubble>
      )}
    </>
  );
}

/** Whether `children` would render anything: false for nothing, `false` or an empty array. */
function hasContent(children: ReactNode): boolean {
  if (Array.isArray(children)) return children.some(hasContent);
  return children !== undefined && children !== null && children !== false && children !== '';
}
