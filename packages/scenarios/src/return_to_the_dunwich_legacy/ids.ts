import { scenarioId } from '@arkham/engine';

/**
 * The ids of the Return to The Dunwich Legacy openers, kept apart from their scenarios so the
 * original openers can ask "if the players have completed" either version without importing the
 * Return to scenario (which imports the original).
 */
export const RETURN_TO_DUNWICH_IDS = {
  extracurricularActivity: scenarioId('return-to-extracurricular-activity'),
  theHouseAlwaysWins: scenarioId('return-to-the-house-always-wins'),
} as const;
