import type {
  AbilityCondition,
  ResolutionStep,
  ScenarioResolutions,
  StoryValue,
} from '@arkham/engine';
import { CIRCLE_STORY } from '../the_circle_undone/story';
import { UNION_AND_DISILLUSION_RESOLUTIONS } from './cards';

/** Translation key prefix of the steps the players do by hand and of R1's question. */
const keyPrefix = 'scenario.unionAndDisillusion.resolution';
const yes: StoryValue = { kind: 'flag', value: true };

const record = (key: string): ResolutionStep => ({ kind: 'record', key, value: yes });
const byHand = (step: string): ResolutionStep => ({
  kind: 'byHand',
  textKey: `${keyPrefix}.${step}`,
});
const flag = (key: string, value = true): AbilityCondition => ({
  kind: 'story',
  story: { kind: 'flag', key, value },
});

/**
 * Act 3 (v. II)'s back: "Remove all [cultist] tokens from the chaos bag … for the remainder of the
 * campaign." Setup used that version for investigators who sided with the coven, are deceiving the
 * Lodge and were inducted into the Inner Circle. It is by hand because only the players know
 * whether act 3 advanced (R5, R6 and R7 come without it too), and a `removeChaosToken` step takes
 * out one token while the bag may hold several.
 */
const removeCultistTokens: ResolutionStep = {
  kind: 'when',
  condition: {
    kind: 'allOf',
    conditions: [
      flag(CIRCLE_STORY.sidedWithTheCoven),
      flag(CIRCLE_STORY.deceivingTheLodge),
      flag(CIRCLE_STORY.inductedIntoTheInnerCircle),
    ],
  },
  then: [byHand('removeCultistTokens')],
};

/**
 * R8, where R3, R4, R6 and R7 end: the Puzzle Box leaves the investigators' decks, the missing
 * persons found alive join (by hand: the Missing Persons section isn't in the app's log), then
 * the victory display's experience and the deck upgrade.
 */
const returnToTheRiverbank: readonly ResolutionStep[] = [
  removeCultistTokens,
  byHand('removePuzzleBox'),
  byHand('missingPersons'),
  { kind: 'awardXp', to: 'each', amount: 0, victoryDisplay: true },
  byHand('upgradeDecks'),
];

/** R3 and R6: the Lodge's ritual bound the revenant for Carl Sanford. */
const sanfordPossessesTheSecrets: readonly ResolutionStep[] = [
  record(CIRCLE_STORY.carlSanfordPossessesTheSecretsOfTheUniverse),
  ...returnToTheRiverbank,
];

/** R4 and R7: the broken ritual let the revenant take Anette Mason. */
export const anettePossessed: readonly ResolutionStep[] = [
  record(CIRCLE_STORY.anetteMasonIsPossessedByEvil),
  ...returnToTheRiverbank,
];

const spellBroken = flag(CIRCLE_STORY.witchesSpellWasBroken);
/**
 * "The investigators rescued Josef / Josef is alive and well", read as "Josef did not disappear
 * into the mist" so that each statement is the opposite of the second bullet's: a log with no
 * Josef record (At Death's Doorstep's R2 and R3 skip Interlude II) counts it for the first
 * bullet, as the guide's own branch does, and the two bullets cannot tie.
 */
const josefSafe: AbilityCondition = flag(CIRCLE_STORY.josefDisappearedIntoTheMist, false);
const fewHereticsUnleashed: AbilityCondition = {
  kind: 'not',
  condition: {
    kind: 'story',
    story: { kind: 'atLeastCount', key: CIRCLE_STORY.hereticsUnleashed, count: 2 },
  },
};

/**
 * R5's comparison: the first bullet ("The witches' spell was broken. The investigators rescued
 * Josef / Josef is alive and well. 1 or fewer heretics were unleashed unto Arkham.") has more true
 * statements than the second, its opposite, when at least two of its three hold.
 */
const firstBulletHasMore: AbilityCondition = {
  kind: 'anyOf',
  conditions: [
    { kind: 'allOf', conditions: [spellBroken, josefSafe] },
    { kind: 'allOf', conditions: [spellBroken, fewHereticsUnleashed] },
    { kind: 'allOf', conditions: [josefSafe, fewHereticsUnleashed] },
  ],
};

/**
 * R5: the investigators fled the island, and the log decides how the ritual ended: R6 when the
 * first bullet has more true statements, R7 when the second has.
 */
const fled: readonly ResolutionStep[] = [
  {
    kind: 'when',
    condition: firstBulletHasMore,
    then: sanfordPossessesTheSecrets,
    otherwise: anettePossessed,
  },
];

/** R2: the investigators stand by Carl Sanford, and the Silver Twilight Lodge wins the campaign. */
const lodgeWins: readonly ResolutionStep[] = [
  record(CIRCLE_STORY.trueWorkOfTheLodgeHasBegun),
  { kind: 'endCampaign', result: 'won' },
];

/**
 * R1: Anette asks whether Carl Sanford will use his power for good. "Yes" leads to R2 and "No" to R3, and only
 * investigators who were inducted into the Inner Circle and are not deceiving the Lodge may answer
 * "Yes", so for anyone else the answer is "No" and R1 goes on to R3 without asking.
 */
const isSanfordGood: readonly ResolutionStep[] = [
  {
    kind: 'when',
    condition: {
      kind: 'allOf',
      conditions: [
        flag(CIRCLE_STORY.inductedIntoTheInnerCircle),
        flag(CIRCLE_STORY.deceivingTheLodge, false),
      ],
    },
    then: [
      {
        kind: 'decide',
        questionKey: `${keyPrefix}.isSanfordGood.question`,
        options: [
          { labelKey: `${keyPrefix}.isSanfordGood.yes`, steps: lodgeWins },
          { labelKey: `${keyPrefix}.isSanfordGood.no`, steps: sanfordPossessesTheSecrets },
        ],
      },
    ],
    otherwise: sanfordPossessesTheSecrets,
  },
];

/**
 * Union and Disillusion's resolutions: R1 from The Binding Rite and R4 from The Broken Rite (act
 * 4), R5 from agenda 2's back or when no resolution was reached. R1 asks Carl Sanford's question
 * and goes on to R2's or R3's steps; R2 ends the campaign: the Silver Twilight Lodge wins.
 */
export const unionAndDisillusionResolutions: ScenarioResolutions = {
  byId: {
    [UNION_AND_DISILLUSION_RESOLUTIONS.bindingRite]: isSanfordGood,
    [UNION_AND_DISILLUSION_RESOLUTIONS.lodgeWins]: lodgeWins,
    [UNION_AND_DISILLUSION_RESOLUTIONS.sanfordTrickedYou]: sanfordPossessesTheSecrets,
    [UNION_AND_DISILLUSION_RESOLUTIONS.brokenRite]: anettePossessed,
    [UNION_AND_DISILLUSION_RESOLUTIONS.fled]: fled,
    [UNION_AND_DISILLUSION_RESOLUTIONS.sanfordPrevails]: sanfordPossessesTheSecrets,
    [UNION_AND_DISILLUSION_RESOLUTIONS.anettePossessed]: anettePossessed,
  },
  none: fled,
};
