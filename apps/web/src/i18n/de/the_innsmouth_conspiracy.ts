import type { CampaignTexts } from '../index';

/** The Innsmouth Conspiracy's German strings: its name, its scenarios and its log. */
export const theInnsmouthConspiracyTexts = {
  scenario: {
    thePitOfDespair: {
      resolution: {
        doNotSpend:
          'Notiert die Erfahrung unter „Nicht ausgegebene Erfahrung“, gebt aber noch nichts davon aus: Der Kampagnenleitfaden sagt euch, wann.',
      },
    },
    theVanishingOfElinaHarper: {
      setup: {
        spendExperience:
          'Vor dem Aufbau: Jeder Ermittler darf jetzt die unter „Nicht ausgegebene Erfahrung“ notierte Erfahrung ausgeben.',
      },
      resolution: {
        doNotSpend:
          'Notiert die Erfahrung unter „Nicht ausgegebene Erfahrung“, gebt aber noch nichts davon aus: Der Kampagnenleitfaden sagt euch, wann.',
      },
      leads: {
        prompt: 'Wie viele Spuren deckt ihr auf? Jede kostet als Gruppe 1 Hinweis pro Ermittler.',
        top1: 'Die oberste Karte des Spurendecks aufdecken',
        top2: 'Die obersten 2 Karten des Spurendecks aufdecken',
        top3: 'Die obersten 3 Karten des Spurendecks aufdecken',
      },
      accuse: {
        prompt: 'Die Runde endet. Erhebt ihr jetzt die Anschuldigung?',
        now: 'Anschuldigung erheben',
        wait: 'Noch nicht',
      },
      accuseSuspect: 'Welcher Verdächtige hat Elina Harper entführt?',
      accuseHideout: 'Wo wird Elina Harper festgehalten?',
      suspect: {
        brianBurnham: 'Brian Burnham',
        otheraGilman: 'Othera Gilman',
        joyceLittle: 'Joyce Little',
        barnabasMarsh: 'Barnabas Marsh',
        zadokAllen: 'Zadok Allen',
        robertFriendly: 'Robert Friendly',
      },
      hideout: {
        innsmouthJail: 'Innsmouth Jail',
        shorewardSlums: 'Shoreward Slums',
        sawboneAlley: 'Sawbone Alley',
        theHouseOnWaterStreet: 'The House on Water Street',
        esotericOrderOfDagon: 'Esoterischer Orden von Dagon',
        newChurchGreen: 'Neuer Kirchplatz',
      },
      kidnapper: {
        brianBurnham: 'Brian Burnham ist der Entführer.',
        otheraGilman: 'Othera Gilman ist die Entführerin.',
        joyceLittle: 'Joyce Little ist die Entführerin.',
        barnabasMarsh: 'Barnabas Marsh ist der Entführer.',
        zadokAllen: 'Zadok Allen ist der Entführer.',
        robertFriendly: 'Robert Friendly ist der Entführer.',
      },
    },
    inTooDeep: {
      resolution: {
        doNotSpend:
          'Notiert die Erfahrung unter „Nicht ausgegebene Erfahrung“, gebt aber noch nichts davon aus: Der Kampagnenleitfaden sagt euch, wann.',
      },
      jailbreak: {
        prompt: 'Welchen Marker entfernt ihr für den Rest der Kampagne aus dem Chaosbeutel?',
        cultist: 'Einen Kultisten-Marker entfernen',
        tablet: 'Einen Steintafel-Marker entfernen',
        elderThing: 'Einen Älteres-Wesen-Marker entfernen',
      },
      teachings: {
        prompt:
          'Nimmt ein Ermittler „Die Lehren des Ordens“ in sein Deck auf und bringt die Karte sofort unter seiner Kontrolle ins Spiel? Sie zählt nicht zur Deckgröße.',
        take: 'Ja, ein Ermittler nimmt sie in sein Deck auf',
        leave: 'Nein, sie bleibt draußen',
      },
    },
  },
  scenarios: {
    thePitOfDespair: 'Die Grube der Verzweiflung',
    theVanishingOfElinaHarper: 'Das Verschwinden der Elina Harper',
    inTooDeep: 'Zu tief drin',
  },
  campaigns: { theInnsmouthConspiracy: 'Die Innsmouth-Verschwörung' },
  // The campaign notes in our own words, not the campaign guide's.
  story: {
    theInnsmouthConspiracy: {
      memoriesRecovered: 'Wiedererlangte Erinnerungen',
      theMissionFailed: { yes: 'Die Mission ist gescheitert.' },
      theMissionWasSuccessful: { yes: 'Die Mission war erfolgreich.' },
      brianBurnhamIsOutForBlood: { yes: 'Brian Burnham will Blut sehen.' },
      otheraGilmanIsOutForBlood: { yes: 'Othera Gilman will Blut sehen.' },
      joyceLittleIsOutForBlood: { yes: 'Joyce Little will Blut sehen.' },
      barnabasMarshIsOutForBlood: { yes: 'Barnabas Marsh will Blut sehen.' },
      zadokAllenIsOutForBlood: { yes: 'Zadok Allen will Blut sehen.' },
      robertFriendlyIsOutForBlood: { yes: 'Robert Friendly will Blut sehen.' },
      innsmouthJailIsUnderlined: {
        yes: 'Mögliche Verstecke: Innsmouth Jail ist unterstrichen, dort wurde Elina Harper festgehalten.',
      },
      shorewardSlumsIsUnderlined: {
        yes: 'Mögliche Verstecke: Shoreward Slums ist unterstrichen, dort wurde Elina Harper festgehalten.',
      },
      sawboneAlleyIsUnderlined: {
        yes: 'Mögliche Verstecke: Sawbone Alley ist unterstrichen, dort wurde Elina Harper festgehalten.',
      },
      theHouseOnWaterStreetIsUnderlined: {
        yes: 'Mögliche Verstecke: The House on Water Street ist unterstrichen, dort wurde Elina Harper festgehalten.',
      },
      esotericOrderOfDagonIsUnderlined: {
        yes: 'Mögliche Verstecke: Esoterischer Orden von Dagon ist unterstrichen, dort wurde Elina Harper festgehalten.',
      },
      newChurchGreenIsUnderlined: {
        yes: 'Mögliche Verstecke: Neuer Kirchplatz ist unterstrichen, dort wurde Elina Harper festgehalten.',
      },
      madeItSafelyToTheirVehicles: {
        yes: 'Die Ermittler haben es sicher bis zu ihren Fahrzeugen geschafft.',
      },
      innsmouthWasConsumedByTheRisingTide: {
        yes: 'Innsmouth wurde durch die steigende Flut verzehrt.',
      },
      interludes: { 'puzzle-pieces': 'Puzzleteile', 'the-syzygy': 'Das Syzygium' },
      theSyzygy: {
        elinaHarper: {
          question:
            'Elina Harper schließt sich euch an: Nimmt ein Ermittler die Story-Unterstützung Elina Harper in sein Deck auf? Sie zählt nicht zur Deckgröße.',
          take: 'Ja, ein Ermittler nimmt sie',
          nobody: 'Nein, ohne sie',
        },
        spendExperience:
          'Jeder Ermittler darf jetzt die unter „Nicht ausgegebene Erfahrung“ notierte Erfahrung ausgeben.',
      },
      puzzlePieces: {
        doNotSpend:
          'Notiert auch die Erfahrung aus den Erinnerungen unter „Nicht ausgegebene Erfahrung“, gebt aber noch nichts davon aus: Der Kampagnenleitfaden sagt euch, wann.',
      },
    },
  },
} satisfies CampaignTexts;
