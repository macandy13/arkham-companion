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
      {(close) => (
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
      )}
    </Menu>
  );
}
