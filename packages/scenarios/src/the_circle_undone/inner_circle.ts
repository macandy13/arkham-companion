import { interludeId, type InterludeDefinition, type InterludeStep } from '@arkham/engine';
import { forTheGreaterGood } from '../for_the_greater_good/scenario';
import { CIRCLE_STORY } from './story';

/** Translation key prefix of the interlude's question and answers. */
const keyPrefix = 'story.theCircleUndone.innerCircle';

/** Writes the flag `key` as `true`: the guide's sentence goes into the log. */
function record(key: string): InterludeStep {
  return { kind: 'record', key, value: { kind: 'flag', value: true } };
}

const yes = (key: string) => ({
  kind: 'story' as const,
  story: { kind: 'flag' as const, key, value: true },
});

/**
 * "Cross off each memento listed under 'Mementos Discovered'": the list is written empty, so later
 * counts of the mementos (Twist of Fate) find none; the crossed-off names stay in the log's
 * history rather than on the sheet, as a name list has no crossed-out entries.
 */
const crossOffTheMementos: InterludeStep = {
  kind: 'record',
  key: CIRCLE_STORY.mementosDiscovered,
  value: { kind: 'list', entries: [] },
};

/**
 * Handing the mementos over makes the investigators Knights of the Inner Circle only if they
 * rescued Josef and told the Lodge about the coven. The up to three questions they then ask Carl
 * Sanford are story alone (the guide keeps their answers off the log), so they are left to the book.
 */
const giveSanfordEverything: readonly InterludeStep[] = [
  crossOffTheMementos,
  {
    kind: 'when',
    condition: {
      kind: 'allOf',
      conditions: [yes(CIRCLE_STORY.rescuedJosef), yes(CIRCLE_STORY.toldTheLodgeAboutTheCoven)],
    },
    then: [record(CIRCLE_STORY.inductedIntoTheInnerCircle)],
  },
];

/**
 * Interlude III, The Inner Circle, after For the Greater Good: Carl Sanford asks the investigators
 * for the mementos they found. It follows only Resolution 1, the one resolution that records the
 * puzzle box opened for members of the Lodge (Resolution 2 records it for those hiding from the
 * Lodge), so its `when` asks both records. R1 leaves the deck upgrade to the interlude's end.
 */
export const theInnerCircle: InterludeDefinition = {
  id: interludeId('the-inner-circle'),
  afterScenario: forTheGreaterGood.id,
  when: {
    kind: 'allOf',
    conditions: [
      yes(CIRCLE_STORY.discoveredHowToOpenThePuzzleBox),
      yes(CIRCLE_STORY.membersOfTheLodge),
    ],
  },
  steps: [
    {
      kind: 'decide',
      questionKey: `${keyPrefix}.question`,
      options: [
        { labelKey: `${keyPrefix}.give`, steps: giveSanfordEverything },
        { labelKey: `${keyPrefix}.lie`, steps: [record(CIRCLE_STORY.keptTheirMementosHidden)] },
      ],
    },
    { kind: 'byHand', textKey: 'scenario.forTheGreaterGood.resolution.upgradeDecks' },
  ],
};
