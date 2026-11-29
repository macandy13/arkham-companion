import type { CardTokens, LocationView } from '@arkham/engine';
import { TokenBubble } from '../tokens/TokenBubble';

/**
 * The token bubble a double tap on a location's tile opens (M6.10, MH.1a), titled with its name:
 * its clues once revealed, since an unrevealed location holds none yet, and its doom, also at
 * none, which the tile only shows once there is some, then any other token on it and the others
 * to place (`TokenBubble`).
 */
export function LocationBubble({
  location,
  tokens,
  anchor,
  onClose,
}: {
  location: LocationView;
  tokens: CardTokens;
  anchor: Element;
  onClose: () => void;
}) {
  return (
    <TokenBubble
      card={location.id}
      title={location.name}
      tokens={tokens}
      usual={location.revealed ? ['clue', 'doom'] : ['doom']}
      anchor={anchor}
      onClose={onClose}
    />
  );
}
