import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ConfirmDialog } from './ConfirmDialog';
import type { CoverAction } from './CoverMenu';
import { CoverRename } from './CoverRename';

/** What a saved game or campaign on the home shelf hands to `useSavedItemActions`. */
interface SavedItem {
  /** The players' title for it, as the cover shows it and the delete question names it. */
  readonly title: string;
  /** The title the rename field starts from: the saved one, blank for a game saved without one. */
  readonly savedTitle: string;
  readonly onRename: (title: string) => void;
  readonly onExport: () => void;
  /** Deletes it, once the players confirmed the question. */
  readonly onDelete: () => void;
  /** What the delete question warns of: a game alone, or a campaign with its games. */
  readonly deleteWarning: string;
}

/** What `useSavedItemActions` gives a cover to place. */
interface SavedItemActions {
  /** Whether the rename field is open, so the cover hides the title it replaces. */
  readonly renaming: boolean;
  /** The ⋮ menu's Rename, which opens `renameField`. */
  readonly rename: CoverAction;
  /** The ⋮ menu's Export. */
  readonly exportItem: CoverAction;
  /** The ⋮ menu's Delete, which opens `deleteQuestion`. */
  readonly remove: CoverAction;
  /** The rename field while it is open, rendered under the title. */
  readonly renameField: ReactNode;
  /** The delete question while it is open, rendered at the cover's end. */
  readonly deleteQuestion: ReactNode;
}

/**
 * The ⋮ menu entries every saved item on the home shelf shares (Rename, Export, Delete), with the
 * rename field and the delete question they open, so a game's and a campaign's cover ask the same
 * way. A cover places `rename`, `exportItem` and `remove` among its own entries, renders
 * `renameField` under its title (and hides the title while `renaming`), and renders
 * `deleteQuestion` at its end.
 */
export function useSavedItemActions({
  title,
  savedTitle,
  onRename,
  onExport,
  onDelete,
  deleteWarning,
}: SavedItem): SavedItemActions {
  const { t } = useTranslation();
  const [renaming, setRenaming] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  return {
    renaming,
    rename: { label: t('games.rename'), icon: 'rename', onSelect: () => setRenaming(true) },
    exportItem: { label: t('games.export'), icon: 'export', onSelect: onExport },
    remove: {
      label: t('games.delete'),
      icon: 'delete',
      danger: true,
      onSelect: () => setConfirmingDelete(true),
    },
    renameField: renaming && (
      <CoverRename title={savedTitle} onRename={onRename} onClose={() => setRenaming(false)} />
    ),
    deleteQuestion: confirmingDelete && (
      <ConfirmDialog
        kicker={t('home.shelf')}
        title={t('games.deleteTitle', { title })}
        confirmLabel={t('games.delete')}
        removes
        onConfirm={onDelete}
        onCancel={() => setConfirmingDelete(false)}
      >
        <p>{deleteWarning}</p>
      </ConfirmDialog>
    ),
  };
}
