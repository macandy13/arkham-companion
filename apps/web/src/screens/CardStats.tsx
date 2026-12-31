import { useId, type ReactNode } from 'react';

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
 * A card's values on its page, one way on every card (MI.14): the number in big print, the printed
 * symbol in its colour beside it and its name small under both, side by side. Used by the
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

/** The most health `HealthMoons` draws moon by moon; more is quicker to read as a number. */
const MOONS_SHOWN = 10;
/** The moons of a line, so an enemy with much health shows two short lines, counted like dice. */
const MOONS_PER_LINE = 5;
/** A moon's place in the drawing's own units: how far apart they stand and how wide each is. */
const MOON = { step: 12, radius: 4.75, margin: 6 } as const;

/**
 * An enemy's health as moons, one for each point it has for the player count, those `left` full and
 * red and the damaged ones empty rings, so a glance tells how near its defeat it is. Named by
 * `name` ("3 / 5"), which it shows instead when there are too many to count at a glance.
 */
export function HealthMoons({ left, max, name }: { left: number; max: number; name: string }) {
  const light = useId();
  if (max < 1 || max > MOONS_SHOWN) return name;
  const columns = Math.min(max, MOONS_PER_LINE);
  const lines = Math.ceil(max / MOONS_PER_LINE);
  return (
    <svg
      role="img"
      aria-label={name}
      data-lines={lines}
      viewBox={`0 0 ${columns * MOON.step} ${lines * MOON.step}`}
    >
      <defs>
        <radialGradient id={light} cx="35%" cy="30%">
          <stop offset="0%" />
          <stop offset="100%" />
        </radialGradient>
      </defs>
      {Array.from({ length: max }, (_, index) => (
        <circle
          key={index}
          cx={(index % MOONS_PER_LINE) * MOON.step + MOON.margin}
          cy={Math.floor(index / MOONS_PER_LINE) * MOON.step + MOON.margin}
          r={MOON.radius}
          {...(index < left ? { fill: `url(#${light})` } : { 'data-empty': '' })}
        />
      ))}
    </svg>
  );
}
