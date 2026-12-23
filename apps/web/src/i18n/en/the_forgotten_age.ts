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
    theDoomOfEztli: {
      setup: {
        fromTheLog:
          "Read the first introduction if you had to wait for more supplies, otherwise the second. An investigator Low on Rations begins with 3 fewer resources. A Poisoned weakness already in an investigator's deck stays there: take that copy out of the set-aside ones. After a replay (Resolution 4), place 1 doom on the Entryway for each time it was reached.",
      },
      resolution: {
        harbinger:
          'If the Harbinger of Valusia is still in play or set aside, write in the log that the Harbinger is still alive, with the damage on it in parentheses.',
        poisoned:
          'Each investigator with a Poisoned weakness in their threat area adds it to their deck. It does not count toward deck size.',
        goBackOrDestroy:
          'Decide as a group. Go back in: Resolution 4, replay The Doom of Eztli from its setup, keeping only the trauma of this game, with no experience; any killed or insane investigator is replaced. Or destroy the temple: Resolution 5, record that you recovered the Relic of Ages (one investigator adds it to their deck), add 10 more marks under Yig’s Fury on top of the vengeance, and earn the experience.',
        relicHolder:
          'If the investigator who held the Relic of Ages resigned, pick Resolution 1. If they were defeated, pick Resolution 3.',
      },
    },
  },
  scenarios: { theUntamedWilds: 'The Untamed Wilds', theDoomOfEztli: 'The Doom of Eztli' },
  campaigns: { theForgottenAge: 'The Forgotten Age' },
  // The campaign notes in our own words, not the campaign guide's.
  story: {
    theForgottenAge: {
      interludes: {
        'the-forgotten-age-prologue': 'Prologue',
        'restless-nights': 'Restless Nights',
      },
      lowOnRations:
        'Low on Rations: choose an investigator who begins the next scenario with 3 fewer resources.',
      medicineAndPoison:
        "Each investigator with medicine may cross it off (in the log's supplies) to remove a Poisoned weakness from any investigator's deck. Each investigator who still has a Poisoned weakness in their deck suffers 1 physical trauma.",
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
      investigatorsRecoveredTheRelic: { yes: 'You recovered the Relic of Ages.' },
      alejandroRecoveredTheRelic: { yes: 'Alejandro recovered the Relic of Ages.' },
    },
  },
} satisfies CampaignTexts;
