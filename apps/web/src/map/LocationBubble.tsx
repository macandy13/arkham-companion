import type { CardTokens, LocationView, ScenarioTokenKind } from '@arkham/engine';
import { useUsualTokens } from '../catalog/table_profile';
import { TokenBubble } from '../tokens/TokenBubble';

/**
 * The token bubble a double tap on a location's tile opens (M6.10, MH.1a), titled with its name:
 * its clues once revealed, since an unrevealed location holds none yet, and its doom, also at
 * none, which the tile only shows once there is some, and any kind the scenario's cards place on
 * locations (`useUsualTokens`: damage on Cairo locations) except clues before it is revealed, then
 * any other token on it and the others
 * to place (`TokenBubble`), the scenario's own kinds (`BoardView.scenarioTokens`, breaches) among
 * them.
 */
export function LocationBubble({
  location,
  tokens,
  scenarioTokens,
  anchor,
  onClose,
}: {
  location: LocationView;
  tokens: CardTokens;
  scenarioTokens: readonly ScenarioTokenKind[];
  anchor: Element;
  onClose: () => void;
}) {
  const usual = useUsualTokens(location.revealed ? ['clue', 'doom'] : ['doom'], 'location').filter(
    (kind) => location.revealed || kind !== 'clue',
  );
  return (
    <TokenBubble
      card={location.id}
      title={location.name}
      tokens={tokens}
      usual={usual}
      scenarioTokens={scenarioTokens}
      anchor={anchor}
      onClose={onClose}
    />
  );
}
