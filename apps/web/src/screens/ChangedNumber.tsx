import './changed_number.css';

/**
 * A number of a card that something in play changes, the one way the app writes it: the printed
 * number struck through, then the one that counts now, green where the change `helps` the players
 * and red where it hurts them. Unchanged, it is the plain number. The reasons ("Obscuring Fog +2")
 * are the text beside it; the element around it names it for screen readers, which skip the
 * printed number. The map's shroud disc draws the same in its drawing (`Shroud`).
 */
export function ChangedNumber({
  printed,
  value,
  helps,
}: {
  printed: number;
  value: number;
  /** Whether the change is good for the players: a higher skill, a lower difficulty. */
  helps: boolean;
}) {
  if (printed === value) return <data value={value}>{value}</data>;
  return (
    <>
      <s aria-hidden="true">{printed}</s>
      <data value={value} data-change={helps ? 'helps' : 'hurts'}>
        {value}
      </data>
    </>
  );
}
