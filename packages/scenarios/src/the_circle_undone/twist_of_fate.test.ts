import { describe, expect, it } from 'vitest';
import { campaign, interludeId, type CampaignLog, type Difficulty } from '@arkham/engine';
import { makeCampaignLog, rolandMember } from '@arkham/engine/test/utils';
import {
  atDeathsDoorstep,
  CIRCLE_STORY,
  disappearanceAtTheTwilightEstate,
  forTheGreaterGood,
  inTheClutchesOfChaos,
  SECRET_NAME_CODES,
  theCircleUndone,
  theSecretName,
  theWagesOfSin,
  theWitchingHour,
  unionAndDisillusion,
} from '../index';

/** A flag record set to true. */
const flag = { kind: 'flag', value: true } as const;

/**
 * The team's log after In the Clutches of Chaos, every scenario before it played, with `story`
 * and the difficulty `difficulty`; Roland Banks carries `earnedCards`.
 */
function afterClutchesOfChaos({
  story,
  difficulty,
  earnedCards,
}: {
  story: CampaignLog['story'];
  difficulty: Difficulty;
  earnedCards: CampaignLog['investigators'][number]['earnedCards'];
}): CampaignLog {
  return makeCampaignLog({
    scenarioIds: theCircleUndone.scenarios,
    difficulty,
    investigators: [{ ...rolandMember, earnedCards }],
    playedScenarios: [
      disappearanceAtTheTwilightEstate.id,
      theWitchingHour.id,
      atDeathsDoorstep.id,
      theSecretName.id,
      theWagesOfSin.id,
      forTheGreaterGood.id,
      unionAndDisillusion.id,
      inTheClutchesOfChaos.id,
    ].map((scenarioId) => ({ scenarioId, outcome: { kind: 'noResolution' } as const })),
    playedInterludes: [
      interludeId('your-fate'),
      interludeId('the-price-of-progress'),
      interludeId('the-point-of-no-return'),
    ],
    position: 8,
    story,
  });
}

/** The commands Twist of Fate writes for `log`. */
function written(log: CampaignLog) {
  const interlude = campaign.findDueInterlude(theCircleUndone, log);
  const proposal = interlude && campaign.proposeInterlude(log, interlude, []);
  return proposal?.kind === 'changes'
    ? proposal.changes.flatMap((change) => (change.kind === 'command' ? [change.command] : []))
    : [];
}

/** The tally marks the commands leave next to "the path winds before you": its last record. */
function pathWinds(log: CampaignLog): number | undefined {
  const value = written(log)
    .flatMap((command) =>
      command.type === 'RecordStory' && command.key === CIRCLE_STORY.pathWindsBeforeYou
        ? [command.value]
        : [],
    )
    .at(-1);
  return value?.kind === 'count' ? value.value : undefined;
}

/** `count` memento names, as "Mementos Discovered" lists them. */
function mementos(count: number): CampaignLog['story'] {
  return {
    [CIRCLE_STORY.mementosDiscovered]: {
      kind: 'list',
      entries: [
        'Gilman’s Journal',
        'Keziah’s Formulae',
        'Wisp of Spectral Mist',
        'Corn Husk Doll',
        'Mesmerizing Flute',
        'Ritual Components',
        'Scrap of Torn Shadow',
      ].slice(0, count),
    },
  };
}

describe('The Circle Undone: Interlude IV, Twist of Fate, after In the Clutches of Chaos', () => {
  it('is due once In the Clutches of Chaos is played', () => {
    const log = afterClutchesOfChaos({ story: {}, difficulty: 'standard', earnedCards: [] });

    expect(campaign.findDueInterlude(theCircleUndone, log)?.id).toBe(interludeId('twist-of-fate'));
  });

  it.each<{ log: string; story: CampaignLog['story']; marks: number }>([
    { log: 'nothing', story: {}, marks: 0 },
    { log: 'the fate accepted', story: { [CIRCLE_STORY.acceptedYourFate]: flag }, marks: 1 },
    {
      log: 'Anette asked for help',
      story: { [CIRCLE_STORY.askedAnetteForAssistance]: flag },
      marks: 2,
    },
    {
      log: 'Sanford asked for help',
      story: { [CIRCLE_STORY.askedSanfordForAssistance]: flag },
      marks: 2,
    },
    { log: '2 mementos', story: mementos(2), marks: 0 },
    { log: '3 mementos', story: mementos(3), marks: 1 },
    { log: '5 mementos', story: mementos(5), marks: 1 },
    { log: '6 mementos', story: mementos(6), marks: 2 },
    {
      log: 'doom drawing ever closer',
      story: { [CIRCLE_STORY.doomDrawsEverCloser]: flag },
      marks: 2,
    },
    {
      log: 'the fate accepted, Sanford asked for help, 7 mementos and doom drawing ever closer',
      story: {
        [CIRCLE_STORY.acceptedYourFate]: flag,
        [CIRCLE_STORY.askedSanfordForAssistance]: flag,
        [CIRCLE_STORY.doomDrawsEverCloser]: flag,
        ...mementos(7),
      },
      marks: 7,
    },
  ])(
    'records $marks tally marks under "the path winds before you" with $log',
    ({ story, marks }) => {
      const log = afterClutchesOfChaos({ story, difficulty: 'standard', earnedCards: [] });

      expect(pathWinds(log)).toBe(marks);
    },
  );

  it('records 1 tally mark when an investigator has The Black Book', () => {
    const log = afterClutchesOfChaos({
      story: {},
      difficulty: 'standard',
      earnedCards: [SECRET_NAME_CODES.theBlackBook],
    });

    expect(pathWinds(log)).toBe(1);
  });

  it.each<{ leader: string; asked: string; difficulty: Difficulty; token: string }>([
    {
      leader: 'Anette',
      asked: CIRCLE_STORY.askedAnetteForAssistance,
      difficulty: 'easy',
      token: '-3',
    },
    {
      leader: 'Anette',
      asked: CIRCLE_STORY.askedAnetteForAssistance,
      difficulty: 'standard',
      token: '-4',
    },
    {
      leader: 'Sanford',
      asked: CIRCLE_STORY.askedSanfordForAssistance,
      difficulty: 'hard',
      token: '-5',
    },
    {
      leader: 'Sanford',
      asked: CIRCLE_STORY.askedSanfordForAssistance,
      difficulty: 'expert',
      token: '-7',
    },
  ])(
    'adds a $token token on $difficulty when the investigators asked $leader for help',
    ({ asked, difficulty, token }) => {
      const log = afterClutchesOfChaos({
        story: { [asked]: flag },
        difficulty,
        earnedCards: [],
      });

      expect(written(log).filter((command) => command.type === 'AddChaosToken')).toEqual([
        { type: 'AddChaosToken', token },
      ]);
    },
  );

  it('adds no token when neither leader was asked for help', () => {
    const log = afterClutchesOfChaos({ story: {}, difficulty: 'standard', earnedCards: [] });

    expect(written(log).filter((command) => command.type === 'AddChaosToken')).toEqual([]);
  });

  it('ends with the deck upgrade In the Clutches of Chaos leaves to it', () => {
    const log = afterClutchesOfChaos({ story: {}, difficulty: 'standard', earnedCards: [] });
    const interlude = campaign.findDueInterlude(theCircleUndone, log);
    const proposal = interlude && campaign.proposeInterlude(log, interlude, []);

    expect(proposal?.kind === 'changes' && proposal.changes.at(-1)).toEqual({
      kind: 'byHand',
      textKey: 'story.theCircleUndone.twistOfFate.upgradeDecks',
    });
  });
});
