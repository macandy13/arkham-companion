import type { ScenarioResolutions } from '@arkham/engine';

/** Translation key prefix for the steps the players do by hand. */
const byHandKeyPrefix = 'scenario.disappearanceAtTheTwilightEstate.resolution';

/**
 * The prologue's only end, "no resolution was reached": there is no positive resolution, every
 * missing person is defeated sooner or later. The players record "X pieces of evidence were left
 * behind" (the clues on act 1a) and each missing person's fate, which the agenda decides as they
 * are eliminated, by hand: the log has no count of tokens on a card yet, and the fates are named
 * on the agenda's back. No experience or trauma reaches the team, as the stand-ins played
 * (`ScenarioDefinition.standIns`).
 */
export const twilightEstateResolutions: ScenarioResolutions = {
  byId: {},
  none: [
    { kind: 'byHand', textKey: `${byHandKeyPrefix}.piecesOfEvidence` },
    { kind: 'byHand', textKey: `${byHandKeyPrefix}.fates` },
  ],
};
