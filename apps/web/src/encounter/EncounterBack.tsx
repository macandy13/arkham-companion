import './encounter_back.css';

/**
 * The back of an encounter card: the bronze relief of tentacles writhing round an open eye, our own
 * render (`--ornament-deck`), the same in every card theme. The header's encounter deck lays its
 * count at its foot (`EncounterPiles`), so this is decoration only.
 */
export function EncounterBack() {
  return <span aria-hidden="true" data-face="encounter-back" />;
}
