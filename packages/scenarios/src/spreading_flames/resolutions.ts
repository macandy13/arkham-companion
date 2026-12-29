import {
  byHand,
  no,
  record,
  victoryXp,
  type ResolutionStep,
  type ScenarioResolutions,
} from '@arkham/engine';
import { ASH_STORY } from '../brethren_of_ash/story';
import { SPREADING_FLAMES_CODES, SPREADING_FLAMES_RESOLUTIONS } from './cards';

/** Translation key prefix for the steps the players do by hand. */
const byHandKeyPrefix = 'scenario.spreadingFlames.resolution';

const upgradeDecks: ResolutionStep = byHand(`${byHandKeyPrefix}.upgradeDecks`);
/** "Each investigator suffers 1 mental trauma, as they are wracked with guilt for letting the university burn." */
const guiltForTheUniversity: ResolutionStep = {
  kind: 'addTrauma',
  to: 'each',
  trauma: 'mental',
  amount: 1,
};
const universityBurned: ResolutionStep = record(ASH_STORY.savedMiskatonicUniversity, no);

/**
 * Resolution 1, which Resolutions 2 and 3 begin with: the investigators defeated the Servant of
 * Flame, one of them (the players choose) earns Dr. Henry Armitage, and everyone earns victory
 * points plus 3. Its last step, "stay or go", is Blaze of Glory's question at the table.
 */
const defeatedTheServant: readonly ResolutionStep[] = [
  record(ASH_STORY.defeatedTheirMaskedPursuer),
  { kind: 'earnCard', to: 'each', card: SPREADING_FLAMES_CODES.drHenryArmitage, choose: true },
  byHand(`${byHandKeyPrefix}.earnArmitage`),
  victoryXp(3),
];

/** Spreading Flames' resolutions, in the campaign guide's order of steps. */
export const spreadingFlamesResolutions: ScenarioResolutions = {
  none: [universityBurned, guiltForTheUniversity, victoryXp(2), upgradeDecks],
  byId: {
    [SPREADING_FLAMES_RESOLUTIONS.stayed]: [
      ...defeatedTheServant,
      record(ASH_STORY.savedMiskatonicUniversity),
      // "Each investigator earns 1 bonus experience and suffers 1 physical trauma from the burns."
      { kind: 'awardXp', to: 'each', amount: 1 },
      { kind: 'addTrauma', to: 'each', trauma: 'physical', amount: 1 },
      upgradeDecks,
    ],
    [SPREADING_FLAMES_RESOLUTIONS.went]: [
      ...defeatedTheServant,
      universityBurned,
      guiltForTheUniversity,
      upgradeDecks,
    ],
  },
};
