import { describe, expect, it } from 'vitest';
import { campaign, type CampaignLog, type ChaosToken } from '@arkham/engine';
import { daisyMember, makeCampaignLog, rolandMember } from '@arkham/engine/test/utils';
import { BLOOD_STORY, CHILDREN_OF_BLOOD_CODES } from '../index';
import { friendsInLowPlaces } from './friends_in_low_places';

const yes = { kind: 'flag', value: true } as const;
const thank = 0;
const join = 1;
const nobodyHasTheBloodBlight = 0;
const someoneHasTheBloodBlight = 1;
const takeCharlie = 0;
const leaveCharlieOut = 1;

/** Roland and Daisy after New Horizons, with `bloodTokens` blood tokens and `story` in the log. */
function logAfterNewHorizons(bloodTokens: number, story: CampaignLog['story']): CampaignLog {
  return makeCampaignLog({
    investigators: [rolandMember, daisyMember],
    chaosBag: ['0', '-1', ...Array<ChaosToken>(bloodTokens).fill('blood')],
    story,
  });
}

const sparedAndSearched = {
  [BLOOD_STORY.sparedJuliaStern]: yes,
  [BLOOD_STORY.completedTheirSearch]: yes,
};

describe('Friends in Low Places', () => {
  it('gives each investigator 1 mental trauma with exactly 12 blood tokens in the bag, asking nothing', () => {
    const proposal = campaign.proposeInterlude(
      logAfterNewHorizons(12, sparedAndSearched),
      friendsInLowPlaces,
      [],
    );

    expect(proposal).toEqual({
      kind: 'changes',
      changes: [rolandMember, daisyMember].map(({ code }) => ({
        kind: 'command',
        command: { type: 'AddTrauma', code, kind: 'mental', amount: 1 },
      })),
    });
  });

  it('asks the lead what to tell Charlie Kane with another number of blood tokens', () => {
    const proposal = campaign.proposeInterlude(
      logAfterNewHorizons(11, sparedAndSearched),
      friendsInLowPlaces,
      [],
    );

    expect(proposal).toMatchObject({
      kind: 'question',
      question: { questionKey: 'story.childrenOfBlood.friendsInLowPlaces.charlie.question' },
    });
  });

  it('gives each investigator 2 bonus experience when the lead thanks Charlie', () => {
    const proposal = campaign.proposeInterlude(
      logAfterNewHorizons(11, sparedAndSearched),
      friendsInLowPlaces,
      [thank],
    );

    expect(proposal).toEqual({
      kind: 'changes',
      changes: [rolandMember, daisyMember].map(({ code }) => ({
        kind: 'command',
        command: { type: 'AwardXp', code, amount: 2 },
      })),
    });
  });

  it.each<{ julia: string; search: string }>([
    { julia: BLOOD_STORY.sparedJuliaStern, search: BLOOD_STORY.completedTheirSearch },
    { julia: BLOOD_STORY.killedJuliaStern, search: BLOOD_STORY.completedTheirSearch },
  ])(
    'asks the players about The Blood Blight after "$julia" and "$search", as Charlie may join',
    ({ julia, search }) => {
      const proposal = campaign.proposeInterlude(
        logAfterNewHorizons(5, { [julia]: yes, [search]: yes }),
        friendsInLowPlaces,
        [join],
      );

      expect(proposal).toMatchObject({
        kind: 'question',
        question: { questionKey: 'story.childrenOfBlood.friendsInLowPlaces.bloodBlight.question' },
      });
    },
  );

  it.each<{ julia: string; search: string }>([
    { julia: BLOOD_STORY.failedToStopJuliaStern, search: BLOOD_STORY.completedTheirSearch },
    { julia: BLOOD_STORY.sparedJuliaStern, search: BLOOD_STORY.didNotCompleteTheirSearch },
  ])('writes nothing after "$julia" and "$search", as Charlie stays away', ({ julia, search }) => {
    const proposal = campaign.proposeInterlude(
      logAfterNewHorizons(5, { [julia]: yes, [search]: yes }),
      friendsInLowPlaces,
      [join],
    );

    expect(proposal).toEqual({ kind: 'changes', changes: [] });
  });

  it('lets one investigator, picked by the players, take Charlie Kane when nobody has The Blood Blight', () => {
    const proposal = campaign.proposeInterlude(
      logAfterNewHorizons(5, sparedAndSearched),
      friendsInLowPlaces,
      [join, nobodyHasTheBloodBlight, takeCharlie],
    );

    expect(proposal).toEqual({
      kind: 'changes',
      changes: [
        {
          kind: 'choice',
          options: [rolandMember, daisyMember].map(({ code }) => ({
            type: 'EarnCard',
            code,
            card: CHILDREN_OF_BLOOD_CODES.charlieKane,
          })),
        },
      ],
    });
  });

  it('writes nothing when the players leave Charlie Kane out', () => {
    const proposal = campaign.proposeInterlude(
      logAfterNewHorizons(5, sparedAndSearched),
      friendsInLowPlaces,
      [join, nobodyHasTheBloodBlight, leaveCharlieOut],
    );

    expect(proposal).toEqual({ kind: 'changes', changes: [] });
  });

  it('writes nothing when someone has The Blood Blight', () => {
    const proposal = campaign.proposeInterlude(
      logAfterNewHorizons(5, sparedAndSearched),
      friendsInLowPlaces,
      [join, someoneHasTheBloodBlight],
    );

    expect(proposal).toEqual({ kind: 'changes', changes: [] });
  });
});
