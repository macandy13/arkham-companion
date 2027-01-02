import { resolutionId } from '@arkham/engine';
import type { CampaignGuide } from '../campaign_guide';
import { theUntamedWilds } from '../the_untamed_wilds/scenario';
import { theDoomOfEztli } from '../the_doom_of_eztli/scenario';
import { threadsOfFate } from '../threads_of_fate/scenario';
import { theBoundaryBeyond } from '../the_boundary_beyond/scenario';
import { heartOfTheEldersPartOne } from '../heart_of_the_elders/part_one';
import { heartOfTheEldersPartTwo } from '../heart_of_the_elders/part_two';
import { theCityOfArchives } from '../the_city_of_archives/scenario';
import { theDepthsOfYoth } from '../the_depths_of_yoth/scenario';
import { shatteredAeons } from '../shattered_aeons/scenario';
import { turnBackTime } from '../turn_back_time/scenario';

const R1 = resolutionId('R1');
const R2 = resolutionId('R2');
const R3 = resolutionId('R3');
const R4 = resolutionId('R4');
const R5 = resolutionId('R5');

/** The heading of the passage a guide prints for "no resolution". */
const NO_RESOLUTION = 'If no resolution was reached';

/**
 * The Forgotten Age's campaign guide (product AHC73, 42 pages) and where each resolution's story
 * starts in it. The Doom of Eztli's "no resolution" sends the players to Resolution 2 or 3 by how
 * they left and by Yig's Fury, so it has no passage of its own here. The Return to box has no guide
 * on FFG's site, so its scenarios have none.
 */
export const FORGOTTEN_AGE_GUIDE: CampaignGuide = {
  pdf: 'https://cdn.svc.asmodee.net/production-fantasyflightgames/uploads/2026/09/ahc73_campaign_guide_v2-compressed.pdf',
  scenarios: {
    [theUntamedWilds.id]: {
      resolutions: {
        [R1]: { page: 6, heading: 'Resolution 1' },
        [R2]: { page: 6, heading: 'Resolution 2' },
      },
      noResolution: { page: 5, heading: NO_RESOLUTION },
    },
    [theDoomOfEztli.id]: {
      resolutions: {
        [R1]: { page: 9, heading: 'Resolution 1' },
        [R2]: { page: 9, heading: 'Resolution 2' },
        [R3]: { page: 9, heading: 'Resolution 3' },
      },
    },
    [threadsOfFate.id]: {
      resolutions: { [R1]: { page: 15, heading: 'Resolution 1' } },
      noResolution: { sameAs: R1 },
    },
    [theBoundaryBeyond.id]: {
      resolutions: {
        [R1]: { page: 19, heading: 'Resolution 1' },
        [R2]: { page: 20, heading: 'Resolution 2' },
      },
      noResolution: { page: 19, heading: NO_RESOLUTION },
    },
    [heartOfTheEldersPartOne.id]: {
      resolutions: { [R1]: { page: 23, heading: 'Resolution 1' } },
      noResolution: { page: 23, heading: NO_RESOLUTION },
    },
    [heartOfTheEldersPartTwo.id]: {
      resolutions: {
        [R1]: { page: 24, heading: 'Resolution 1' },
        [R2]: { page: 24, heading: 'Resolution 2' },
      },
      noResolution: { page: 24, heading: NO_RESOLUTION },
    },
    [theCityOfArchives.id]: {
      resolutions: { [R1]: { page: 27, heading: 'Resolution 1' } },
      noResolution: { page: 27, heading: NO_RESOLUTION },
    },
    [theDepthsOfYoth.id]: {
      resolutions: {
        [R1]: { page: 31, heading: 'Resolution 1' },
        [R2]: { page: 32, heading: 'Resolution 2' },
      },
      noResolution: { sameAs: R1 },
    },
    [shatteredAeons.id]: {
      resolutions: {
        [R1]: { page: 35, heading: 'Resolution 1' },
        [R2]: { page: 36, heading: 'Resolution 2' },
        [R3]: { page: 36, heading: 'Resolution 3' },
        [R4]: { page: 36, heading: 'Resolution 4' },
        [R5]: { page: 36, heading: 'Resolution 5' },
      },
      noResolution: { sameAs: R4 },
    },
    [turnBackTime.id]: {
      resolutions: { [R1]: { page: 38, heading: 'Resolution 1' } },
      noResolution: { page: 38, heading: NO_RESOLUTION },
    },
  },
};
