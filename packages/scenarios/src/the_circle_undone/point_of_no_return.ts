import { interludeId, type InterludeDefinition, type InterludeStep } from '@arkham/engine';
import { forTheGreaterGood } from '../for_the_greater_good/scenario';
import { CIRCLE_STORY } from './story';

/** Translation key prefix of the choice's question and answers. */
const keyPrefix = 'story.theCircleUndone.pointOfNoReturn';

/** Writes the flag `key` as `true`: the guide's sentence goes into the log. */
function record(key: string): InterludeStep {
  return { kind: 'record', key, value: { kind: 'flag', value: true } };
}

/**
 * Union and Disillusion's intro, the point of no return: the investigators help complete the
 * Lodge's ritual or stop it. It writes only to the campaign log before the scenario's setup, which
 * reads it (the braziers, act 3 and 4), so, like the tarot reading and the Lodge's question, it is
 * an interlude after the previous scenario, played after The Inner Circle when that is due.
 */
export const thePointOfNoReturn: InterludeDefinition = {
  id: interludeId('the-point-of-no-return'),
  afterScenario: forTheGreaterGood.id,
  steps: [
    {
      kind: 'decide',
      questionKey: `${keyPrefix}.question`,
      options: [
        { labelKey: `${keyPrefix}.help`, steps: [record(CIRCLE_STORY.sidedWithTheLodge)] },
        { labelKey: `${keyPrefix}.stop`, steps: [record(CIRCLE_STORY.sidedWithTheCoven)] },
      ],
    },
  ],
};
