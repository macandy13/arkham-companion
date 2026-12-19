import type { ReactNode } from 'react';

/**
 * The printed symbol a card's value is shown with (MI.14): the enemy's fight and evade (the combat
 * and agility symbols), health, a location's shroud, clues, doom and victory points. A value with
 * no printed symbol (the set-aside cards, a scenario's counters) shows its number and name alone.
 */
type StatSymbol = 'fight' | 'health' | 'evade' | 'shroud' | 'clues' | 'doom' | 'victory';

/** One value on a card's page: its symbol, its name and the number (`left / printed` for a pool). */
export interface CardStat {
  readonly symbol?: StatSymbol;
  readonly label: string;
  readonly value: ReactNode;
}

/**
 * A card's values on its page, one way on every card (MI.14): the printed symbol in its disc, the
 * number in big print beside it and its name small under the number, side by side. Used by the
 * enemy, location, agenda, act and scenario pages; `children` are more rows of the same list (the
 * scenario's own counters, `ScenarioCounterRows`).
 */
export function CardStats({
  stats,
  children,
}: {
  stats: readonly CardStat[];
  children?: ReactNode;
}) {
  return (
    <dl data-part="stats">
      {stats.map(({ symbol, label, value }) => (
        <div key={label} {...(symbol === undefined ? {} : { 'data-stat-symbol': symbol })}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
      {children}
    </dl>
  );
}
