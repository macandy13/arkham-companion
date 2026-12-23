import {
  interludeId,
  type InterludeDefinition,
  type InterludeStep,
  type StoryCondition,
} from '@arkham/engine';
import { newHorizons } from '../new_horizons/scenario';
import { CHILDREN_OF_BLOOD_CODES } from './cards';
import { BLOOD_STORY } from './story';

/** The translation keys of the interlude's texts, below the campaign's story key. */
const textKey = 'story.childrenOfBlood.friendsInLowPlaces';

const holds = (key: string): StoryCondition => ({ kind: 'flag', key, value: true });

/**
 * "Any one investigator may become the bearer of the Charlie Kane story asset": a choice, so
 * the players may also leave him out.
 */
const offerCharlieKane: InterludeStep = {
  kind: 'decide',
  questionKey: `${textKey}.bearer.question`,
  options: [
    {
      labelKey: `${textKey}.bearer.take`,
      steps: [
        { kind: 'earnCard', to: 'each', choose: true, card: CHILDREN_OF_BLOOD_CODES.charlieKane },
      ],
    },
    { labelKey: `${textKey}.bearer.nobody`, steps: [] },
  ],
};

/**
 * "No investigator has The Blood Blight weakness in their deck", asked of the players: the log
 * lists the copies resolutions gave, but not those the sealed blood tokens give, which the
 * players add by hand.
 */
const askForTheBloodBlight: InterludeStep = {
  kind: 'decide',
  questionKey: `${textKey}.bloodBlight.question`,
  options: [
    {
      labelKey: `${textKey}.bloodBlight.nobody`,
      steps: [offerCharlieKane],
    },
    { labelKey: `${textKey}.bloodBlight.someone`, steps: [] },
  ],
};

/** Charlie joins only if the search was completed and nobody holds The Blood Blight. */
const ifTheSearchWasCompleted: InterludeStep = {
  kind: 'when',
  condition: { kind: 'story', story: holds(BLOOD_STORY.completedTheirSearch) },
  then: [askForTheBloodBlight],
};

/**
 * Interlude: Friends in Low Places (Children of Blood, campaign guide pp. 18–20), between New
 * Horizons and Blood Money. With exactly 12 blood tokens in the campaign's bag Charlie Kane flees
 * and each investigator suffers 1 mental trauma. Otherwise the lead investigator decides: thank
 * Charlie (2 bonus experience each), or ask him along, and he joins, as one investigator's story
 * asset, only if the investigators spared or killed Julia Stern, completed their search and none
 * of them has The Blood Blight in their deck. Upgrading decks afterwards is the players' own.
 */
export const friendsInLowPlaces: InterludeDefinition = {
  id: interludeId('friends-in-low-places'),
  afterScenario: newHorizons.id,
  steps: [
    {
      kind: 'when',
      condition: { kind: 'chaosBag', token: 'blood', count: 12 },
      then: [{ kind: 'addTrauma', to: 'each', trauma: 'mental', amount: 1 }],
      otherwise: [
        {
          kind: 'decide',
          questionKey: `${textKey}.charlie.question`,
          options: [
            {
              labelKey: `${textKey}.charlie.thank`,
              steps: [{ kind: 'awardXp', to: 'each', amount: 2 }],
            },
            {
              labelKey: `${textKey}.charlie.join`,
              steps: [
                // "spared … or killed Julia Stern": the log holds at most one of the two.
                {
                  kind: 'when',
                  condition: { kind: 'story', story: holds(BLOOD_STORY.sparedJuliaStern) },
                  then: [ifTheSearchWasCompleted],
                  otherwise: [
                    {
                      kind: 'when',
                      condition: { kind: 'story', story: holds(BLOOD_STORY.killedJuliaStern) },
                      then: [ifTheSearchWasCompleted],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
  ],
};
