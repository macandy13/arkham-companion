import { Fragment, useId } from 'react';
import { useTranslation } from 'react-i18next';
import { ModalDialog } from './ModalDialog';

/** Cards to pick from under one heading (`title`), or under none when the dialog lists one kind. */
export interface CardPickGroup<Card> {
  readonly key: string;
  readonly title?: string;
  readonly cards: readonly Card[];
}

/**
 * Pick one card by name from a list (`groups`), with Cancel: the player card to attach to a
 * location or enemy, the weakness an investigator drew. A tap on a name closes the dialog and
 * hands the card to `onPick`. With `search` a search box above the list narrows it, and the
 * caller filters `groups` by its text; `empty` says why nothing is listed. A `ModalDialog`, so
 * Escape closes only it, not the details it opened from; it leaves the phone's back gesture to
 * those details (`useBackCloses`), since each card entry's back step closes every card that
 * listens.
 */
export function CardPickDialog<Card extends { readonly name: string }>({
  name,
  title,
  groups,
  keyOf,
  search,
  empty,
  onPick,
  onClose,
}: {
  /** The dialog's `data-dialog`, which its styles and tests find it by. */
  name: string;
  title: string;
  groups: readonly CardPickGroup<Card>[];
  keyOf: (card: Card) => string;
  search?: { label: string; text: string; onChange: (text: string) => void };
  empty?: string;
  onPick: (card: Card) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const titleId = useId();
  const list = (cards: readonly Card[]) => (
    <ul>
      {cards.map((card) => (
        <li key={keyOf(card)}>
          <button
            type="button"
            onClick={() => {
              onClose();
              onPick(card);
            }}
          >
            {card.name}
          </button>
        </li>
      ))}
    </ul>
  );
  return (
    <ModalDialog aria-labelledby={titleId} data-dialog={name} onCancel={onClose}>
      <h2 id={titleId}>{title}</h2>
      {search && (
        <input
          type="search"
          aria-label={search.label}
          placeholder={search.label}
          value={search.text}
          onChange={(event) => search.onChange(event.target.value)}
        />
      )}
      {groups.map(({ key, title: heading, cards }) =>
        heading === undefined ? (
          <Fragment key={key}>{list(cards)}</Fragment>
        ) : (
          <section key={key} aria-label={heading}>
            <h3>{heading}</h3>
            {list(cards)}
          </section>
        ),
      )}
      {groups.length === 0 && empty !== undefined && <p>{empty}</p>}
      <footer>
        <button type="button" onClick={onClose}>
          {t('games.cancel')}
        </button>
      </footer>
    </ModalDialog>
  );
}
