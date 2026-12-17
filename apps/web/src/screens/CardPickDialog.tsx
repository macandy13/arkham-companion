import { Fragment, useId } from 'react';
import { useTranslation } from 'react-i18next';
import { ModalDialog } from './ModalDialog';

/** Cards to pick from under one heading (`title`), or under none when the dialog lists one kind. */
export interface CardPickGroup<Card> {
  readonly key: string;
  readonly title?: string;
  readonly cards: readonly Card[];
}

/** The list of `CardPickList`: the cards, a search box and why nothing is listed. */
export interface CardPickListProps<Card extends { readonly name: string }> {
  groups: readonly CardPickGroup<Card>[];
  keyOf: (card: Card) => string;
  search?: { label: string; text: string; onChange: (text: string) => void };
  empty?: string;
  onPick: (card: Card) => void;
}

/**
 * The cards to pick one from by name (`groups`), a tap on a name handing it to `onPick`: with
 * `search` a search box above the list narrows it, and the caller filters `groups` by its text;
 * `empty` says why nothing is listed. `CardPickDialog` holds it in a dialog of its own; a card
 * dialog that turns its page to it (the investigator's card's Draw a weakness) holds it on that page.
 */
export function CardPickList<Card extends { readonly name: string }>({
  groups,
  keyOf,
  search,
  empty,
  onPick,
}: CardPickListProps<Card>) {
  const list = (cards: readonly Card[]) => (
    <ul>
      {cards.map((card) => (
        <li key={keyOf(card)}>
          <button type="button" onClick={() => onPick(card)}>
            {card.name}
          </button>
        </li>
      ))}
    </ul>
  );
  return (
    <>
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
    </>
  );
}

/**
 * Pick one card by name from a list (`CardPickList`), with Cancel: the player card to attach to a
 * location or enemy, the weakness an investigator drew on the phone's expanded investigator bar.
 * A tap on a name closes the dialog and hands the card to `onPick`. A `ModalDialog`, so Escape
 * closes only it, not the details it opened from; it leaves the phone's back gesture to those
 * details (`useBackCloses`), since each card entry's back step closes every card that listens.
 */
export function CardPickDialog<Card extends { readonly name: string }>({
  name,
  title,
  onPick,
  onClose,
  ...list
}: CardPickListProps<Card> & {
  /** The dialog's `data-dialog`, which its styles and tests find it by. */
  name: string;
  title: string;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const titleId = useId();
  return (
    <ModalDialog aria-labelledby={titleId} data-dialog={name} onCancel={onClose}>
      <h2 id={titleId}>{title}</h2>
      <CardPickList
        {...list}
        onPick={(card) => {
          onClose();
          onPick(card);
        }}
      />
      <footer>
        <button type="button" onClick={onClose}>
          {t('games.cancel')}
        </button>
      </footer>
    </ModalDialog>
  );
}
