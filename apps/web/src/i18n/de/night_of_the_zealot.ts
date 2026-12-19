import type { CampaignTexts } from '../index';

/** Night of the Zealot's German strings: its name, scenarios, scenario choices and story records. */
export const nightOfTheZealotTexts = {
  scenario: {
    theGathering: {
      whatsGoingOn: {
        prompt: 'Der Ermittlungsleiter muss entscheiden',
        discard: 'Jeder Ermittler wirft 1 zufällige Karte aus seiner Hand ab',
        horror: 'Der Ermittlungsleiter erleidet 2 Horror',
      },
      cryptChill: {
        prompt: '{{card}}: Du musst',
        asset: '1 Vorteilskarte, die du kontrollierst, wählen und abwerfen',
        damage: 'Keine Vorteilskarte unter deiner Kontrolle: 2 Schaden erleiden',
      },
      burnTheHouse: {
        prompt: 'Der Ermittlungsleiter muss entscheiden',
        burn: 'Das Haus niederbrennen',
        spare: 'Das Haus stehen lassen',
      },
      resolution: {
        earnLita:
          'Der Ermittlungsleiter darf Lita Chantler in sein Deck aufnehmen; sie zählt nicht zur Deckgröße.',
        upgradeDecks: 'Jeder Ermittler gibt Erfahrung für Deckverbesserungen aus.',
        replaceKilled:
          'Wessen Ermittler getötet wurde, wählt einen neuen Ermittler für das nächste Szenario. Bleibt kein Ermittler zur Wahl, endet die Kampagne und die Spieler verlieren.',
        earnLitaIfLeadKilled:
          'Hat niemand aufgegeben, wählt einen der neuen Ermittler, der Lita Chantler erhält. Wer sie erhalten hat, darf sie in sein Deck aufnehmen; sie zählt nicht zur Deckgröße.',
      },
    },
    theMidnightMasks: {
      graveyard: {
        prompt: '{{card}}: Du musst entweder',
        horror: '2 Horror erleiden',
        rivertown: 'Nach Rivertown bewegen',
      },
      huntingShadow: {
        prompt: '{{card}}: Du musst entweder',
        clue: '1 Hinweis ausgeben',
        damage: '2 Schaden erleiden',
      },
      resolution: {
        upgradeDecks: 'Jeder Ermittler gibt Erfahrung für Deckverbesserungen aus.',
      },
    },
    theDevourerBelow: {
      offerOfPower: {
        prompt: '{{card}}: Du musst entweder',
        doom: '2 Karten ziehen und 2 Verderben auf die aktuelle Agenda legen',
        horror: '2 Horror erleiden',
      },
      quietGlade: {
        prompt: '{{card}}: 1 Schaden oder 1 Horror heilen',
        damage: '1 Schaden heilen',
        horror: '1 Horror heilen',
      },
      litaSacrifice: {
        prompt: '{{card}}: Kontrollierst du Lita Chantler?',
        sacrifice: 'Ja: Wirf Lita Umôrdhoth vor',
        noLita: 'Nein',
      },
      umordhothsWrath: {
        prompt: '{{card}}: Für diesen Punkt musst du entweder',
        discard: 'Eine Karte aus deiner Hand wählen und ablegen',
        wounds: '1 Schaden und 1 Horror erleiden',
      },
      resolution: {
        upgradeDecks: 'Jeder Ermittler gibt Erfahrung für Deckverbesserungen aus.',
        removeLita: 'Entfernt Lita Chantler aus dem Deck, in dem sie ist.',
        madnessWeakness: 'Jeder Ermittler nimmt eine zufällige Schwäche „Wahnsinn“ in sein Deck.',
      },
      setup: {
        pastMidnight: 'Jeder Spieler legt 2 zufällige Karten aus seiner Starthand ab.',
      },
    },
    returnToTheGathering: {
      zealotsSeal: {
        prompt: '{{card}}: Wie viele Karten hast du auf der Hand?',
        few: '3 oder weniger: Nimm 1 Schaden und 1 Horror',
        many: '4 oder mehr: Probe auf Willenskraft (2)',
      },
      chillFromBelow: {
        prompt: '{{card}}: Für diesen Punkt musst du 1 zufällige Karte aus deiner Hand ablegen',
        discard: '1 zufällige Karte ablegen',
        handEmpty: 'Meine Hand ist leer: Nimm 1 Schaden',
      },
    },
    returnToTheMidnightMasks: {
      discipleOfTheDevourer: {
        prompt: '{{card}}: Du musst entweder',
        doom: '1 Verderben auf ihn legen',
        clue: '1 deiner Hinweise an seinen Ort legen',
      },
      rivertown: {
        prompt: '{{card}}: Wie viele Willenskraft-Symbole hat die abgelegte Karte?',
        icons1: '1 Symbol',
        icons2: '2 Symbole',
        icons3: '3 Symbole',
        icons4: '4 Symbole',
      },
    },
    returnToTheDevourerBelow: {
      umordhothsHunger: {
        prompt: '{{card}}: Ist deine Hand nach dem zufälligen Ablegen leer?',
        cardsLeft: 'Nein, ich habe noch Karten auf der Hand',
        handEmpty: 'Ja, meine Hand ist leer: Ich werde getötet',
      },
    },
  },
  scenarios: {
    theGathering: 'Die Zusammenkunft',
    theMidnightMasks: 'Die Mitternachtsmasken',
    theDevourerBelow: 'Der Verschlinger aus der Tiefe',
    returnToTheGathering: 'Rückkehr zu: Die Zusammenkunft',
    returnToTheMidnightMasks: 'Rückkehr zu: Die Mitternachtsmasken',
    returnToTheDevourerBelow: 'Rückkehr zu: Der Verschlinger aus der Tiefe',
  },
  campaigns: {
    nightOfTheZealot: 'Die Nacht des Zeloten',
    returnToTheNightOfTheZealot: 'Rückkehr zu: Die Nacht des Zeloten',
  },
  story: {
    nightOfTheZealot: {
      houseStillStanding: {
        yes: 'Euer Haus steht noch.',
        no: 'Euer Haus ist niedergebrannt.',
      },
      ghoulPriestStillAlive: { yes: 'Der Ghulpriester ist noch dort draußen.' },
      litaForcedToFindOthers: { yes: 'Lita musste sich anderswo Hilfe suchen.' },
      itIsPastMidnight: { yes: 'Es war nach Mitternacht.' },
      arkhamSuccumbed: { yes: 'Arkham fiel Umôrdhoths Rache zum Opfer.' },
      ritualBroken: { yes: 'Ihr habt das Ritual zur Beschwörung Umôrdhoths gebrochen.' },
      umordhothRepelled: { yes: 'Ihr habt Umôrdhoth zurückgeschlagen.' },
      litaSacrificed: { yes: 'Ihr habt Lita Chantler Umôrdhoth geopfert.' },
      cultistsWeInterrogated: 'Verhörte Kultisten',
      cultistsWhoGotAway: 'Entkommene Kultisten',
    },
  },
} as const satisfies CampaignTexts;
