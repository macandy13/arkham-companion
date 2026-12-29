import {
  interludeId,
  type InterludeDefinition,
  type InterludeStep,
  byHand,
  logSays,
  record,
} from '@arkham/engine';
import { atDeathsDoorstep } from '../at_deaths_doorstep/scenario';
import { CIRCLE_STORY } from './story';

/** Translation key prefix of the interlude's questions and answers. */
const keyPrefix = 'story.theCircleUndone.priceOfProgress';

/** Josef got away, and Carl Sanford's men take the investigators for enemies. */
const josefDisappeared: readonly InterludeStep[] = [
  record(CIRCLE_STORY.josefDisappearedIntoTheMist),
  record(CIRCLE_STORY.enemiesOfTheLodge),
];

/** Carl Sanford's offer to join the Lodge: refuse, agree, or agree and lie. */
const answerTheLodge: InterludeStep = {
  kind: 'decide',
  questionKey: `${keyPrefix}.lodge`,
  options: [
    { labelKey: `${keyPrefix}.refuse`, steps: [record(CIRCLE_STORY.enemiesOfTheLodge)] },
    {
      labelKey: `${keyPrefix}.agree`,
      steps: [record(CIRCLE_STORY.membersOfTheLodge), { kind: 'addChaosToken', token: 'cultist' }],
    },
    {
      labelKey: `${keyPrefix}.lie`,
      steps: [
        record(CIRCLE_STORY.membersOfTheLodge),
        { kind: 'addChaosToken', token: 'cultist' },
        record(CIRCLE_STORY.deceivingTheLodge),
      ],
    },
  ],
};

/**
 * Interlude II, The Price of Progress, after At Death's Doorstep: where Josef Meiger ended up
 * decides whether Carl Sanford offers the investigators a place in the Silver Twilight Lodge. The
 * players answer from the table they just left (Josef in the victory display or beneath the
 * Entry Hall, else which of the two holds more Silver Twilight enemies), as the game's end does
 * not keep that table. The guide skips it after R2 and R3, which leave the investigators outside
 * the realm with nothing learned or never return; only R1 records that they escaped. Its
 * readings that depend on a Silver Twilight investigator or on being hunted change nothing in the
 * log, so they are left to the book.
 */
export const thePriceOfProgress: InterludeDefinition = {
  id: interludeId('the-price-of-progress'),
  afterScenario: atDeathsDoorstep.id,
  when: logSays(CIRCLE_STORY.escapedTheSpectralRealm),
  steps: [
    {
      kind: 'decide',
      questionKey: `${keyPrefix}.whereIsJosef`,
      options: [
        { labelKey: `${keyPrefix}.victoryDisplay`, steps: josefDisappeared },
        {
          labelKey: `${keyPrefix}.beneathEntryHall`,
          steps: [
            record(CIRCLE_STORY.rescuedJosef),
            { kind: 'awardXp', to: 'each', amount: 2 },
            answerTheLodge,
          ],
        },
        {
          labelKey: `${keyPrefix}.neither`,
          steps: [
            {
              kind: 'decide',
              questionKey: `${keyPrefix}.compareSilverTwilight`,
              options: [
                { labelKey: `${keyPrefix}.moreInVictoryDisplay`, steps: josefDisappeared },
                { labelKey: `${keyPrefix}.equal`, steps: josefDisappeared },
                {
                  labelKey: `${keyPrefix}.moreBeneathEntryHall`,
                  steps: [record(CIRCLE_STORY.josefIsAlive), answerTheLodge],
                },
              ],
            },
          ],
        },
      ],
    },
    // R1 leaves the deck upgrade to the interlude, after Josef's bonus experience.
    byHand('scenario.atDeathsDoorstep.resolution.upgradeDecks'),
  ],
};
