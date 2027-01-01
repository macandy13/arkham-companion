import { useTranslation } from 'react-i18next';
import { Menu, MenuEntries, type MenuAction } from './Menu';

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
  readonly actions: readonly MenuAction[];
}) {
  const { t } = useTranslation();
  return (
    <Menu icon="more" label={t('home.more', { title })}>
      {(close) => <MenuEntries actions={actions} close={close} />}
    </Menu>
  );
}
