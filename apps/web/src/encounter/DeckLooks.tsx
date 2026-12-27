import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { zoneKey, type Zone, type ZoneKey } from '@arkham/engine';
import { NO_LOOK, type DeckLook } from './looked_at';

/** The looks at the decks' tops the header keeps, by deck (`DeckLooksProvider`). */
interface DeckLooks {
  of: (zone: Zone) => DeckLook;
  set: (zone: Zone, look: DeckLook) => void;
}

const DeckLooksContext = createContext<DeckLooks | undefined>(undefined);

/**
 * Keeps what the players looked at on each deck's Draw tab (MF.21e) for as long as the header is
 * shown, not only while the dialog is open: the cards turned over stay face up after a draw or
 * when the dialog closes, and the deck in the header shows the top one (`EncounterPiles`). The look
 * is the screen's own knowledge, never the game's: it lasts while the looked-at cards stay on top
 * and the cards under them keep their order (`cardsLookedAt`), so an undo that puts a drawn card
 * back brings it back too.
 */
export function DeckLooksProvider({ children }: { children: ReactNode }) {
  const [looks, setLooks] = useState<ReadonlyMap<ZoneKey, DeckLook>>(new Map());
  const of = useCallback((zone: Zone) => looks.get(zoneKey(zone)) ?? NO_LOOK, [looks]);
  const set = useCallback(
    (zone: Zone, look: DeckLook) => setLooks((all) => new Map(all).set(zoneKey(zone), look)),
    [],
  );
  const value = useMemo(() => ({ of, set }), [of, set]);
  return <DeckLooksContext value={value}>{children}</DeckLooksContext>;
}

/**
 * The look at `zone`'s top and its setter: the header's (`DeckLooksProvider`), or without one (a
 * dialog on its own, in a test) the caller's own, which ends when it unmounts.
 */
export function useDeckLook(zone: Zone): [DeckLook, (look: DeckLook) => void] {
  const shared = useContext(DeckLooksContext);
  const [own, setOwn] = useState<DeckLook>(NO_LOOK);
  if (shared === undefined) return [own, setOwn];
  return [shared.of(zone), (look) => shared.set(zone, look)];
}
