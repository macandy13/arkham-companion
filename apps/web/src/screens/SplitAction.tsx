import { useId, useState, type MouseEvent } from 'react';
import { ActionButton, type ActionIcon } from './ActionRow';
import { PaperBubble } from './PaperBubble';
import './menu_bubble.css';

/** One way to take an action: a line of a `SplitAction`'s menu, or the tap of its pill. */
export interface ActionWay {
  /** Unique among the action's ways (the React key). */
  key: string;
  /** Its full name, also the menu line ("Fight · 1 action", "Fight by card effect · Daisy Walker"). */
  name: string;
  /** The actions it counts off, as `ActionButton.actions`: 0 free, none for a card effect. */
  actions?: number;
  onPick: () => void;
}

/**
 * The rarer ways of an action that its menu keeps behind a last line (MF.22b), which shows them
 * in place when tapped: hidden, never gone, so a card that asks for one still reaches it.
 */
export interface MoreWays {
  /** The last line's name ("More places…"). */
  name: string;
  ways: readonly ActionWay[];
}

/**
 * One action of a details window's action row as a single pill (ME.31): a tap takes it the
 * usual way, the turn investigator's `primary` with its cost arrows, and a ⋮ beside it opens a
 * menu of every way, `primary` first, then the other `ways` (without an action, by card effect
 * for each investigator). Without a `primary`, as outside an investigator's turn, the pill
 * itself opens the menu. One pill per action instead of a button per way keeps the row short:
 * the other ways are rare, but must stay one step away. The menu is a sheet of paper floating
 * from the pressed control (`PaperBubble`, MI.9), titled with what it does and pointing at it,
 * under it where it fits: over the page rather than in it, so a window's scrolling page can't cut
 * it off, and scrolling inside when long. It closes on a pick, Escape (which then does not close
 * the window around it) or a press elsewhere. `more` ends the menu with a line that opens the
 * rarer ways in place (`MoreWays`).
 */
export function SplitAction({
  icon,
  caption,
  waysName,
  primary,
  ways,
  more,
  disabled,
}: {
  icon: ActionIcon;
  caption: string;
  /** Names the menu and the control that opens it ("Ways to fight"). */
  waysName: string;
  primary?: ActionWay;
  ways: readonly ActionWay[];
  more?: MoreWays | undefined;
  disabled: boolean;
}) {
  // The control that opened the menu, which it floats from; none while it is closed.
  const [anchor, setAnchor] = useState<HTMLButtonElement>();
  const [showsMore, setShowsMore] = useState(false);
  const close = () => {
    setAnchor(undefined);
    setShowsMore(false);
  };
  const menuId = useId();
  const moreWays = more?.ways ?? [];

  if (primary !== undefined && ways.length === 0 && moreWays.length === 0)
    return (
      <ActionButton
        icon={icon}
        {...(primary.actions === undefined ? {} : { actions: primary.actions })}
        caption={caption}
        name={primary.name}
        disabled={disabled}
        onClick={primary.onPick}
      />
    );
  const all = primary === undefined ? ways : [primary, ...ways];
  if (all.length + moreWays.length === 0) return null;
  const toggle = {
    'aria-expanded': anchor !== undefined,
    'aria-controls': menuId,
    onClick: (event: MouseEvent<HTMLButtonElement>) =>
      anchor === undefined ? setAnchor(event.currentTarget) : close(),
  };
  const listed = showsMore ? [...all, ...moreWays] : all;
  return (
    <div data-split>
      {primary === undefined ? (
        <button
          type="button"
          data-icon={icon}
          aria-label={waysName}
          disabled={disabled}
          {...toggle}
        >
          {caption}
        </button>
      ) : (
        <>
          <ActionButton
            icon={icon}
            {...(primary.actions === undefined ? {} : { actions: primary.actions })}
            caption={caption}
            name={primary.name}
            disabled={disabled}
            onClick={primary.onPick}
          />
          <button
            type="button"
            data-icon="more"
            aria-label={waysName}
            disabled={disabled}
            {...toggle}
          />
        </>
      )}
      {anchor !== undefined && (
        <PaperBubble anchor={anchor} title={waysName} kind="menu" side="below" onClose={close}>
          <ul id={menuId} aria-label={waysName}>
            {listed.map((way) => (
              <li key={way.key}>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    close();
                    way.onPick();
                  }}
                >
                  {way.name}
                </button>
              </li>
            ))}
            {more !== undefined && moreWays.length > 0 && !showsMore && (
              <li>
                <button
                  type="button"
                  data-more
                  disabled={disabled}
                  onClick={() => setShowsMore(true)}
                >
                  {more.name}
                </button>
              </li>
            )}
          </ul>
        </PaperBubble>
      )}
    </div>
  );
}
