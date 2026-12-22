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
    newHorizons: {
      setup: {
        searchTime: 'Wann durchsuchen die Ermittler die Fabrik?',
        duringTheDay: 'Am Tag',
        afterDark: 'Nach Einbruch der Dunkelheit',
        startingFactoryFloor:
          'Jeder Ermittler beginnt an einem Fabrikhallen-Ort seiner Wahl: Versetzt alle, die Factory Floor (East) wählen, dorthin; sie sind dann mit dem Factory Worker dort in einen Kampf verwickelt statt mit dem in Factory Floor (West).',
      },
      resolution: {
        spendToRemoveBlood:
          'Die Ermittler dürfen gemeinsam insgesamt 2 Erfahrung pro Ermittler ausgeben, um 1 Blut-Marker aus dem Chaosbeutel zu entfernen.',
        sanguineSong:
          'Wenn die Ermittler ein Blatt mit arkanen Symbolen gefunden haben, wählt einen Ermittler, der Träger der Story-Unterstützung Sanguine Song wird.',
        forgedPermit:
          'Wenn die Ermittler gefälschte Genehmigungen gefunden haben, wählt einen Ermittler, der Träger der Story-Unterstützung Forged Permit wird.',
        sealedBlood:
          'Jeder Ermittler, der das Szenario mit 2 auf ihm versiegelten Blut-Markern beendet hat, wird Träger der Schwäche The Blood Blight, falls er es nicht schon ist. Legt dann alle versiegelten Blut-Marker zurück in den Chaosbeutel.',
      },
    },
    bloodMoney: {
      resolution: {
        civilianXp:
          'Jeder Ermittler erhält 1 Bonus-Erfahrung für jeden Zivilisten-Gegner, der bei Szenarioende unter der Szenario-Übersichtskarte lag.',
        sealedBlood:
          'Jeder Ermittler, der das Szenario mit 2 auf ihm versiegelten Blut-Markern beendet hat, wird Träger der Schwäche The Blood Blight, falls er es nicht schon ist. Hat mindestens 1 Ermittler The Blood Blight im Deck, kommt die Belohnung Chosen of Zburamoarte in den Spielerkartenvorrat.',
        sealedBloodOnly:
          'Jeder Ermittler, der das Szenario mit 2 auf ihm versiegelten Blut-Markern beendet hat, wird Träger der Schwäche The Blood Blight, falls er es nicht schon ist.',
        epilogueOne: 'Lest Epilog 1 im Kampagnenleitfaden.',
        epilogueTwo: 'Lest Epilog 2 im Kampagnenleitfaden.',
        epilogueTwoAndFour: 'Lest Epilog 2 und 4 im Kampagnenleitfaden.',
        epilogueThree: 'Lest Epilog 3 im Kampagnenleitfaden.',
      },
    },
  },
  scenarios: {
    riverOfBlood: 'River of Blood',
    newHorizons: 'New Horizons',
    bloodMoney: 'Blood Money',
  },
  campaigns: { childrenOfBlood: 'Children of Blood' },
  story: {
    childrenOfBlood: {
      interludes: { 'friends-in-low-places': 'Friends in Low Places' },
      friendsInLowPlaces: {
        charlie: {
          question: 'Der leitende Ermittler entscheidet, was er Charlie Kane sagt.',
          thank: 'Charlie für die Hilfe danken',
          join: 'Charlie bitten mitzukommen',
        },
        bearer: {
          question: 'Wird ein Ermittler Träger der Story-Vorteilskarte Charlie Kane?',
          take: 'Ein Ermittler nimmt Charlie Kane',
          nobody: 'Niemand nimmt ihn',
        },
        bloodBlight: {
          question: 'Hat ein Ermittler die Schwäche The Blood Blight in seinem Deck?',
          nobody: 'Kein Ermittler hat sie',
          someone: 'Mindestens ein Ermittler hat sie',
        },
      },
      sparedJuliaStern: { yes: 'Ihr habt Julia Stern verschont.' },
      killedJuliaStern: { yes: 'Ihr habt Julia Stern getötet.' },
      failedToStopJuliaStern: { yes: 'Ihr konntet Julia Stern nicht aufhalten.' },
      didNotCompleteTheirSearch: { yes: 'Ihr habt eure Suche nicht abgeschlossen.' },
      completedTheirSearch: { yes: 'Ihr habt eure Suche abgeschlossen.' },
      leftZburamoarteAlive: { yes: 'Ihr habt Zburamoarte am Leben gelassen.' },
      defeatedZburamoarte: { yes: 'Ihr habt Zburamoarte besiegt.' },
      leftToTheCultsMercy: { yes: 'Ihr wart dem Kult ausgeliefert.' },
      stoppedTheChildrenOfBlood: { yes: 'Ihr habt die Kinder des Blutes aufgehalten.' },
      failedToStopTheChildrenOfBlood: {
        yes: 'Ihr konntet die Kinder des Blutes nicht aufhalten.',
      },
    },
  },
} satisfies CampaignTexts;
