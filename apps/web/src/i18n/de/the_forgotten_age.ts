import type { CampaignTexts } from '../index';

/**
 * The Forgotten Age's German strings: its name, its scenarios, the steps done by hand and its
 * log. The scenario and campaign titles stay English until the German printing's are checked.
 */
export const theForgottenAgeTexts = {
  scenario: {
    theUntamedWilds: {
      resolution: {
        poisoned:
          'Jeder Ermittler mit einer Vergiftet-Schwäche in seiner Bedrohungszone nimmt sie in sein Deck. Sie zählt nicht zur Deckgröße.',
      },
    },
  },
  scenarios: { theUntamedWilds: 'The Untamed Wilds' },
  campaigns: { theForgottenAge: 'The Forgotten Age' },
  story: {
    theForgottenAge: {
      interludes: { 'the-forgotten-age-prologue': 'Prolog' },
      expeditionLeader:
        'Spielt Ursula Downs, Leo Anderson oder Monterey Jack in dieser Kampagne mit, wählt einen von ihnen als Expeditionsleiter: Er beginnt die ersten beiden Szenarien als Ermittlungsleiter.',
      yigsFury: 'Yigs Zorn',
      waitedForAdditionalSupplies: { yes: 'Ihr musstet auf weitere Vorräte warten.' },
      ichtacaObservedYourProgress: { yes: 'Ichtaca hat euer Vorankommen genau beobachtet.' },
      earnedIchtacasTrust: { yes: 'Ihr habt Ichtacas Vertrauen gewonnen.' },
      ichtacaIsWary: { yes: 'Ichtaca ist euch gegenüber misstrauisch.' },
      alejandroFollowedIntoTheRuins: {
        yes: 'Alejandro ist euch in die Ruinen gefolgt.',
        no: 'Alejandro ist im Lager geblieben.',
      },
      clearedAPathToTheRuins: { yes: 'Ihr habt einen Weg zu den Ruinen von Eztli freigelegt.' },
    },
  },
} satisfies CampaignTexts;
