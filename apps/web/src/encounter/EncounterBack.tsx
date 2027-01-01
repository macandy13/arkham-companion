import type { EncounterDeckName, ScenarioDeck } from '@arkham/engine';
import './encounter_back.css';

/**
 * The back of an encounter card: the bronze relief of tentacles writhing round an open eye, our own
 * render (`--ornament-deck`), the same in every card theme. A `deck` beside the encounter deck has a
 * relief of its own, so the header's piles are told apart at a glance: the hooded figure of the
 * cultists, the vines and compass of the exploration deck, the chained star of the heretics and the
 * Spectral skull; one without its own keeps the eye. The header's decks lay their count at its foot
 * (`EncounterPiles`), so this is decoration only.
 */
export function EncounterBack({ deck }: { deck?: ScenarioDeck | EncounterDeckName | undefined }) {
  return <span aria-hidden="true" data-face="encounter-back" data-deck={deck} />;
}
