import type { ChaosToken, ScenarioDefinition } from '@arkham/engine';
import { mapValues } from '@arkham/util';
import { theUntamedWilds } from '../the_untamed_wilds/scenario';

/** The Untamed Wilds' bag of each difficulty with `tokens` added. */
const wildsBagWith = (...tokens: ChaosToken[]): ScenarioDefinition['chaosBag'] =>
  mapValues(theUntamedWilds.chaosBag, (bag) => [...bag, ...tokens]);

/**
 * The chaos bags the campaign guide's "Standalone Mode" boxes print: the campaign's with the
 * symbol tokens the campaign has added by then. A box prints one bag, whose number tokens are the
 * campaign's on Standard; on the other difficulties the number tokens are that difficulty's (our
 * reading).
 */
export const STANDALONE_BAGS = {
  /** The Doom of Eztli. */
  eztli: wildsBagWith('cultist'),
  /** Threads of Fate to The City of Archives. */
  fromThreadsOfFate: wildsBagWith('cultist', 'tablet'),
} as const;
