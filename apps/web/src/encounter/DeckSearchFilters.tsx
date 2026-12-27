import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { assertNever } from '@arkham/util';
import { searchFilterKey, type SearchFilter } from '@arkham/carddata';
import { genericSearchesBeside, type DeckQuery } from './deck_search';

/** A quick filter's pill caption: "Ghoul enemies", "Swarm of Rats", "Top 9". */
function filterLabel(t: TFunction, filter: SearchFilter): string {
  switch (filter.kind) {
    case 'type':
      return t(`encounter.search.type.${filter.type}`);
    case 'trait':
      return filter.type === undefined
        ? filter.trait
        : t(`encounter.search.traitOf.${filter.type}`, { trait: filter.trait });
    case 'name':
      return filter.name;
    case 'nonElite':
      return t('encounter.search.nonElite');
    case 'top':
      return t('encounter.search.top', { count: filter.count });
    default:
      return assertNever(filter);
  }
}

/**
 * The deck search's controls (MF.21d) above its cards: a field for part of a card's name or trait,
 * the quick filters as one choice of pills (this scenario's own first, `scenario`, read from its
 * cards' "search … for" lines, then the generic ones it lacks, `genericSearchesBeside`, after
 * "Any card"), and two boxes: also search the discard pile (`withDiscard`, only for a deck that has
 * one, as most such lines say "the encounter deck and discard pile") and show every card in deck
 * order, which reveals the order and so starts unticked.
 */
export function DeckSearchFilters({
  query,
  onQuery,
  scenario,
  withDiscard,
  inDeckOrder,
  onInDeckOrder,
}: {
  query: DeckQuery;
  onQuery: (query: DeckQuery) => void;
  scenario: readonly SearchFilter[];
  withDiscard: { checked: boolean; onChange: (checked: boolean) => void } | undefined;
  inDeckOrder: boolean;
  onInDeckOrder: (checked: boolean) => void;
}) {
  const { t } = useTranslation();
  const name = useId();
  const picked = query.filter === undefined ? undefined : searchFilterKey(query.filter);
  const pill = (filter: SearchFilter | undefined) => {
    const key = filter === undefined ? 'any' : searchFilterKey(filter);
    return (
      <label key={key}>
        <input
          type="radio"
          name={name}
          checked={filter === undefined ? picked === undefined : picked === key}
          onChange={() => onQuery({ ...query, filter })}
        />
        {filter === undefined ? t('encounter.search.any') : filterLabel(t, filter)}
      </label>
    );
  };
  return (
    <form
      role="search"
      aria-label={t('encounter.search.label')}
      onSubmit={(e) => e.preventDefault()}
    >
      <input
        type="search"
        aria-label={t('encounter.search.text')}
        placeholder={t('encounter.search.text')}
        value={query.text}
        onChange={(event) => onQuery({ ...query, text: event.target.value })}
      />
      {scenario.length > 0 && (
        <fieldset data-segmented>
          <legend>{t('encounter.search.scenario')}</legend>
          {scenario.map(pill)}
        </fieldset>
      )}
      <fieldset data-segmented>
        <legend>{t('encounter.search.quick')}</legend>
        {pill(undefined)}
        {genericSearchesBeside(scenario).map(pill)}
      </fieldset>
      {withDiscard && (
        <label>
          <input
            type="checkbox"
            checked={withDiscard.checked}
            onChange={(event) => withDiscard.onChange(event.target.checked)}
          />
          {t('encounter.search.withDiscard')}
        </label>
      )}
      <label>
        <input
          type="checkbox"
          checked={inDeckOrder}
          onChange={(event) => onInDeckOrder(event.target.checked)}
        />
        {t('encounter.search.inDeckOrder')}
      </label>
    </form>
  );
}
