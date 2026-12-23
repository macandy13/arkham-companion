import { interludeId, type InterludeDefinition } from '@arkham/engine';
import { atDeathsDoorstep } from '../at_deaths_doorstep/scenario';
import { CIRCLE_STORY } from '../the_circle_undone/story';

/** Translation key prefix of the intro's question and answers. */
const keyPrefix = 'story.theCircleUndone.tellTheLodge';

/**
 * The Secret Name's intro for members of the Lodge: Carl Sanford asks what the investigators know
 * of the witches. Telling him records that they told the Lodge and adds a cultist token; lying
 * records that they hid it. It writes only to the campaign log before the scenario's setup, so,
 * like the tarot reading, it is an interlude after the previous scenario, played after The Price
 * of Progress and only for members of the Lodge; the other intros are story alone.
 */
export const tellTheLodge: InterludeDefinition = {
  id: interludeId('tell-the-lodge'),
  afterScenario: atDeathsDoorstep.id,
  when: {
    kind: 'story',
    story: { kind: 'flag', key: CIRCLE_STORY.membersOfTheLodge, value: true },
  },
  steps: [
    {
      kind: 'decide',
      questionKey: `${keyPrefix}.question`,
      options: [
        {
          labelKey: `${keyPrefix}.tell`,
          steps: [
            {
              kind: 'record',
              key: CIRCLE_STORY.toldTheLodgeAboutTheCoven,
              value: { kind: 'flag', value: true },
            },
            { kind: 'addChaosToken', token: 'cultist' },
          ],
        },
        {
          labelKey: `${keyPrefix}.lie`,
          steps: [
            {
              kind: 'record',
              key: CIRCLE_STORY.hidTheirKnowledgeOfTheCoven,
              value: { kind: 'flag', value: true },
            },
          ],
        },
      ],
    },
  ],
};
