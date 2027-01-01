import { useTranslation } from 'react-i18next';
import { Menu } from './Menu';

/** The line icons a cover's menu entries take (base.css draws each). */
type CoverActionIcon = 'campaign-log' | 'rename' | 'duplicate' | 'export' | 'delete';

/** One entry of a cover's ⋮ menu. */
export interface CoverAction {
  readonly label: string;
  readonly icon: CoverActionIcon;
  /** Removes something, so the entry is red. */
  readonly danger?: true;
  readonly onSelect: () => void;
}

/**
 * A cover's ⋮ menu at the end of its foot (MD.3b): a round icon button that opens its actions
 * under it, drawn by base.css's menu rule, each with its line icon and Delete in red. Choosing an
 * action closes it again, as do a press elsewhere and Escape (`Menu`).
 */
export function CoverMenu({
  title,
  actions,
}: {
  /** The cover's title, which names the menu among the shelf's other covers. */
  readonly title: string;
  readonly actions: readonly CoverAction[];
}) {
  const { t } = useTranslation();
  return (
    <Menu icon="more" label={t('home.more', { title })}>
      {(close) => <MenuEntries actions={actions} close={close} />}
    </Menu>
  );
}

/**
 * A menu's action entries as one list, each with its line icon and Delete in red; choosing one
 * closes the menu (`close`) before it acts. A cover's menu and a screen's entries in the app bar's
 * (`AppBarContent.actions`) share it.
 */
export function MenuEntries({
  actions,
  close,
}: {
  readonly actions: readonly CoverAction[];
  readonly close: () => void;
}) {
  return (
    <ul>
      {actions.map(({ label, icon, danger, onSelect }) => (
        <li key={label}>
          <button
            type="button"
            data-icon={icon}
            data-danger={danger}
            onClick={() => {
              close();
              onSelect();
            }}
          >
            {label}
          </button>
        </li>
      ))}
    </ul>
  );
}
