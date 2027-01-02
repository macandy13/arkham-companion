import { logSays, resolutionId, type LogCondition } from '@arkham/engine';
import type { CampaignGuide, GuideSection } from '../campaign_guide';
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
import {
  EXPEDITIONS_END,
  FORGOTTEN_AGE_EPILOGUE,
  FORGOTTEN_AGE_PROLOGUE,
  JUNGLE_BECKONS,
  RESTLESS_NIGHTS,
  THE_DARKNESS,
  THE_DRIVE_SOUTH,
  THOSE_HELD_CAPTIVE,
} from './campaign';
import { FORGOTTEN_AGE_STORY as story } from './story';
import { FORGOTTEN_AGE_SUPPLIES as supplies } from './supplies';

const R1 = resolutionId('R1');
const R2 = resolutionId('R2');
const R3 = resolutionId('R3');
const R4 = resolutionId('R4');
const R5 = resolutionId('R5');

/** The heading of the passage a guide prints for "no resolution". */
const NO_RESOLUTION = 'If no resolution was reached';

/** "If any investigator has <supply>". */
function carried(supply: (typeof supplies)[keyof typeof supplies]): LogCondition {
  return { kind: 'supply', supply };
}

/**
 * The sections each investigator reads for themselves: their Poisoned weakness, their rations,
 * each read after the interlude's step `step` checks the supplies (the medicine, the provisions
 * crossed off).
 */
const poisonSpreads = (page: number, step: number): GuideSection => ({
  page,
  heading: 'The Poison Spreads',
  atTheTable: true,
  step,
  checksFirst: true,
});
const lowOnRations = (page: number, step: number): GuideSection => ({
  page,
  heading: 'Low on Rations',
  atTheTable: true,
  step,
  checksFirst: true,
});
/** Those with a blanket read the first, the rest the second; then the trauma of step `step`. */
const restfulSleep = (page: number, step: number): GuideSection[] => [
  { page, heading: 'Restful Sleep', atTheTable: true },
  { page, heading: 'Tossing and Turning', atTheTable: true, step },
];

/**
 * The Forgotten Age's campaign guide (product AHC73, 42 pages) and where each resolution's story
 * starts in it. The Doom of Eztli's "no resolution" sends the players to Resolution 2 or 3 by how
 * they left and by Yig's Fury, so it has no passage of its own here. The interludes' sections
 * follow the app's interludes: the drive south is The Boundary Beyond's opening story and its
 * checks, which the app plays as an interlude of its own, and Resupply Point and the skip of
 * Heart of the Elders, Part 1 have no story. Expedition's End is played only when the
 * investigators recovered the relic, so its fifth section never comes up. The Return to box has no
 * guide on FFG's site, so its scenarios have none.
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
  interludes: {
    [FORGOTTEN_AGE_PROLOGUE.id]: [{ page: 4, heading: 'Prologue' }],
    [RESTLESS_NIGHTS.id]: [
      ...restfulSleep(7, 0),
      lowOnRations(7, 1),
      // The lookout is the lead investigator's pick, whose own binoculars decide.
      {
        page: 7,
        heading: 'Shapes in the Trees',
        when: carried(supplies.binoculars),
        atTheTable: true,
      },
      { page: 7, heading: 'Eyes in the Dark', atTheTable: true, step: 2 },
      poisonSpreads(7, 3),
    ],
    [EXPEDITIONS_END.id]: [
      // The lead investigator decides where the relic goes right after reading the first.
      { page: 10, heading: 'Expedition’s End 1', step: 0 },
      { page: 11, heading: 'Expedition’s End 2', recorded: story.gaveRelicToAlejandro, step: 0 },
      { page: 11, heading: 'Expedition’s End 3', recorded: story.gaveRelicToHarlan, step: 0 },
      { page: 11, heading: 'Expedition’s End 4' },
    ],
    [THE_DRIVE_SOUTH.id]: [
      { page: 17, heading: 'Scenario IV' },
      { page: 17, heading: 'Ichtaca’s Quest', when: logSays(story.forgedABondWithIchtaca) },
      { page: 17, heading: 'Silent Journey', when: logSays(story.ichtacaIsInTheDark) },
      { page: 17, heading: 'Arcane Thrumming', when: logSays(story.foundTheMissingRelic) },
      { page: 17, heading: 'Growing Concern', when: logSays(story.relicIsMissing) },
      { page: 17, heading: 'Alejandro’s Thoughts', when: logSays(story.rescuedAlejandro) },
      { page: 17, heading: 'An Empty Seat', when: logSays(story.alejandroIsMissing) },
      { page: 17, heading: 'Out of Gas', unless: carried(supplies.gasoline), step: 0 },
    ],
    [JUNGLE_BECKONS.id]: [
      // The gasoline is crossed off after the opening; only when none was is Out of Gas read.
      { page: 20, heading: 'Interlude III', step: 0 },
      { page: 20, heading: 'Out of Gas', recorded: story.outOfGasInTheJungle, step: 0 },
      { page: 20, heading: 'A Path Discovered', when: carried(supplies.map), step: 1 },
      lowOnRations(20, 2),
      poisonSpreads(21, 3),
      { page: 21, heading: 'Patterns in the Stone', when: carried(supplies.canteen) },
      { page: 21, heading: 'Secrets in the Stone', unless: carried(supplies.canteen) },
      {
        page: 21,
        heading: 'Faith Restored',
        when: {
          kind: 'allOf',
          conditions: [
            { kind: 'chaosBag', token: 'cultist', atLeast: 2 },
            logSays(story.forgedABondWithIchtaca),
            logSays(story.ichtacaHasConfidence),
          ],
        },
        step: 4,
      },
    ],
    [THOSE_HELD_CAPTIVE.id]: [
      // Both hang on whether The Custodian was under an investigator's control, which the
      // interlude asks before either is read.
      {
        page: 28,
        heading: 'A Mind Recovered',
        recorded: story.alejandroRemembersEverything,
        step: 1,
      },
      { page: 28, heading: 'Forever Lost', recorded: story.alejandroIsSetAgainstYou, step: 1 },
      { page: 28, heading: 'The Way Is Open', when: carried(supplies.chalk) },
      { page: 28, heading: 'The Way Is Shut', unless: carried(supplies.chalk), step: 2 },
      lowOnRations(28, 3),
      poisonSpreads(28, 4),
      ...restfulSleep(29, 5),
    ],
    [THE_DARKNESS.id]: [
      { page: 32, heading: 'The Darkness 1', when: logSays(story.fellIntoTheDepths) },
      { page: 32, heading: 'The Darkness 2' },
      { page: 33, heading: 'Arcane Thrumming', when: logSays(story.foundTheMissingRelic) },
      { page: 33, heading: 'Growing Concern', when: logSays(story.relicIsMissing), step: 0 },
      {
        page: 33,
        heading: 'Final Dawning',
        when: {
          kind: 'allOf',
          conditions: [
            logSays(story.foundTheMissingRelic),
            logSays(story.investigatorsRecoveredTheRelic),
            logSays(story.forgingOwnPath),
          ],
        },
        step: 0,
      },
      { page: 33, heading: 'Torchlight', when: carried(supplies.torches), step: 1 },
      { page: 33, heading: 'The Abyss', unless: carried(supplies.torches), step: 1 },
      {
        page: 33,
        heading: 'Reading Signs',
        when: { kind: 'allOf', conditions: [carried(supplies.torches), carried(supplies.map)] },
        step: 1,
      },
    ],
    [FORGOTTEN_AGE_EPILOGUE.id]: [{ page: 37, heading: 'Epilogue', step: 0 }],
  },
};
