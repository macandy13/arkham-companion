import type { CampaignTexts } from '../index';

/** The Forgotten Age's English strings: its name, its scenarios, the steps done by hand and its log. */
export const theForgottenAgeTexts = {
  scenario: {
    theUntamedWilds: {
      resolution: {
        poisoned:
          'Each investigator with a Poisoned weakness in their threat area adds it to their deck. It does not count toward deck size.',
      },
    },
  },
  scenarios: { theUntamedWilds: 'The Untamed Wilds' },
  campaigns: { theForgottenAge: 'The Forgotten Age' },
  // The campaign notes in our own words, not the campaign guide's.
  story: {
    theForgottenAge: {
      interludes: { 'the-forgotten-age-prologue': 'Prologue' },
      expeditionLeader:
        'If Ursula Downs, Leo Anderson or Monterey Jack plays in this campaign, choose one of them as the expedition leader: they begin the first two scenarios as the lead investigator.',
      yigsFury: "Yig's Fury",
      waitedForAdditionalSupplies: { yes: 'You had to wait for more supplies.' },
      ichtacaObservedYourProgress: { yes: 'Ichtaca watched your progress closely.' },
      earnedIchtacasTrust: { yes: "You earned Ichtaca's trust." },
      ichtacaIsWary: { yes: 'Ichtaca is wary of you.' },
      alejandroFollowedIntoTheRuins: {
        yes: 'Alejandro followed you into the ruins.',
        no: 'Alejandro stayed at the camp.',
      },
      clearedAPathToTheRuins: { yes: 'You cleared a path to the Eztli ruins.' },
    },
  },
} satisfies CampaignTexts;
