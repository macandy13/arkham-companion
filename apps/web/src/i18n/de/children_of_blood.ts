import type { CampaignTexts } from '../index';

/** Children of Blood's German strings: its name, its scenarios, the steps done by hand and its log. */
export const childrenOfBloodTexts = {
  scenario: {
    riverOfBlood: {
      setup: {
        beneathTheLairs:
          'Mischt die obersten 2 Karten des Begegnungsdecks mit der beiseitegelegten Julia Stern. Legt je 1 dieser Karten zufällig und verdeckt unter jeden Unterschlupf-Ort.',
        prologueExperience:
          'Prolog auf Schwer oder Experte: Jeder Ermittler darf die Kampagne mit 5 Bonus-Erfahrung beginnen und sein Deck vor diesem Szenario verbessern.',
      },
      resolution: {
        spendToRemoveBlood:
          'Die Ermittler dürfen gemeinsam insgesamt 2 Erfahrung ausgeben, um 1 Blut-Marker aus dem Chaosbeutel zu entfernen.',
        fangOfZburamoarte:
          'Wenn ihr auf Unvisited Isle einen Opferdolch gefunden habt, wählt einen Ermittler, der Träger der Story-Unterstützung Fang of Zburamoarte wird.',
        sealedBlood:
          'Jeder Ermittler, der das Szenario mit 3 auf ihm versiegelten Blut-Markern beendet hat, wird Träger der Schwäche The Blood Blight, falls er es nicht schon ist. Legt dann alle versiegelten Blut-Marker zurück in den Chaosbeutel.',
      },
    },
  },
  scenarios: { riverOfBlood: 'River of Blood' },
  campaigns: { childrenOfBlood: 'Children of Blood' },
  story: {
    childrenOfBlood: {
      sparedJuliaStern: { yes: 'Ihr habt Julia Stern verschont.' },
      killedJuliaStern: { yes: 'Ihr habt Julia Stern getötet.' },
      failedToStopJuliaStern: { yes: 'Ihr konntet Julia Stern nicht aufhalten.' },
    },
  },
} satisfies CampaignTexts;
