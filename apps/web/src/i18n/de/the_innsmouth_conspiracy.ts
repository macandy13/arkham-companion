import type { CampaignTexts } from '../index';

/** The Innsmouth Conspiracy's German strings: its name, its scenarios and its log. */
export const theInnsmouthConspiracyTexts = {
  scenario: {
    theInnsmouthConspiracy: {
      riptide: {
        prompt: '{{card}}: Du musst',
        asset: '1 Vorteilskarte, die du kontrollierst, wählen und abwerfen',
        resources:
          'Keine Vorteilskarte unter deiner Kontrolle: 1 Ressource pro Punkt verlieren, um den du versagt hast',
      },
    },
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
    devilReef: {
      setup: {
        removeElina:
          'Sucht in jedem Ermittlerdeck nach Elina Harper und entfernt sie für dieses Szenario aus dem Spiel.',
        dawsonInHand:
          'Die Mission war erfolgreich: Sucht in der Sammlung nach Thomas Dawson und fügt ihn der Starthand eines beliebigen Ermittlers als zusätzliche Karte hinzu.',
        dawsonInDeck:
          'Sucht in der Sammlung nach Thomas Dawson und mischt ihn für dieses Szenario in das Deck eines Ermittlers.',
      },
      resolution: {
        doNotSpend:
          'Notiert die Erfahrung unter „Nicht ausgegebene Erfahrung“, gebt aber noch nichts davon aus: Der Kampagnenleitfaden sagt euch, wann.',
        keepTheKeys:
          'Lasst den lila, den weißen und den schwarzen Schlüssel, wo sie sind: Das nächste Zwischenspiel fragt, wo jeder von ihnen geendet hat.',
      },
    },
    horrorInHighGear: {
      setup: {
        vehicles: {
          question:
            'In welchen Wagen steigt ihr ein? Thomas Dawsons Wagen und Elina Harpers Wagen gleichen sich bis auf den Namen, und in jeden passen bis zu 2 Ermittler.',
          thomas: 'Thomas Dawsons Wagen',
          elina: 'Elina Harpers Wagen',
          oneEach: 'Jeder einen Wagen, der Ermittlungsleiter in Thomas Dawsons Wagen',
        },
        whoRidesAlone: {
          question:
            'In jeden Wagen passen höchstens 2 Ermittler. Wer fährt allein in Elina Harpers Wagen? Die anderen beiden steigen in Thomas Dawsons Wagen.',
          lead: 'Der Ermittlungsleiter',
          second: 'Der zweite Ermittler in Spielerreihenfolge',
          third: 'Der dritte Ermittler in Spielerreihenfolge',
        },
        whoRidesWithTheLead: {
          question:
            'In jeden Wagen passen 2 Ermittler. Wer fährt mit dem Ermittlungsleiter in Thomas Dawsons Wagen? Die anderen beiden steigen in Elina Harpers Wagen.',
          second: 'Der zweite Ermittler in Spielerreihenfolge',
          third: 'Der dritte Ermittler in Spielerreihenfolge',
          fourth: 'Der vierte Ermittler in Spielerreihenfolge',
        },
        drivers:
          'Bestimmt den Fahrer jedes Wagens, in dem 2 Ermittler sitzen: Der erste von ihnen in Spielerreihenfolge fährt, bis ihr das Steuer in den Details des Wagens übergebt.',
      },
    },
    aLightInTheFog: {
      setup: {
        idol: 'Der Götze wurde zum Leuchtturm gebracht: Durchsucht die Sammlung nach Verwitterter Götze und legt ihn als nicht im Spiel befindlich beiseite.',
        mantle:
          'Der Mantel wurde zum Leuchtturm gebracht: Durchsucht die Sammlung nach Mantel des Erwachten und legt ihn als nicht im Spiel befindlich beiseite.',
        headdress:
          'Der Kopfschmuck wurde zum Leuchtturm gebracht: Durchsucht die Sammlung nach Kopfschmuck aus Y’ha-nthlei und legt ihn als nicht im Spiel befindlich beiseite.',
      },
      flashbackToken: {
        prompt: 'Welchen Marker entfernt ihr für den Rest der Kampagne aus dem Chaosbeutel?',
        cultist: 'Einen Kultisten-Marker entfernen',
        tablet: 'Einen Steintafel-Marker entfernen',
        elderThing: 'Einen Älteres-Wesen-Marker entfernen',
      },
      resignedFromTheMoonRoom:
        'Denkt daran, dass ein Ermittler im Raum des Mondes aufgegeben hat: Notiert, wer, denn jeder von ihnen besitzt einen Taucheranzug.',
      resolution: {
        blackKey: {
          question: 'Lag der schwarze Schlüssel bei Spielende auf dem aktuellen Szenenblatt?',
          yes: 'Ja: Die Ermittler besitzen eine Karte von Y’ha-nthlei',
          no: 'Nein',
        },
        redKey: {
          question: 'Lag der rote Schlüssel bei Spielende auf dem aktuellen Szenenblatt?',
          yes: 'Ja: Die Ermittler besitzen den Schlüssel nach Y’ha-nthlei',
          no: 'Nein',
        },
        relics:
          'Für jede beiseitegelegte Relikt-Storyvorteilskarte, die während dieses Szenarios der Hand eines Ermittlers hinzugefügt worden ist, darf ein beliebiger Ermittler wählen, sie seinem Deck hinzuzufügen. Sie zählt nicht gegen seine Deckgröße.',
        divingSuit:
          'Jeder Ermittler, der im Raum des Mondes aufgegeben hat, notiert im Kampagnenlogbuch, dass er einen Taucheranzug besitzt.',
        doNotSpend:
          'Notiert die Erfahrung unter „Nicht ausgegebene Erfahrung“, gebt aber noch nichts davon aus: Der Kampagnenleitfaden sagt euch, wann.',
      },
    },
    theLairOfDagon: {
      setup: {
        elina:
          'Sucht Elina Harper aus dem Deck jedes Ermittlers und entfernt sie für dieses Szenario aus dem Spiel.',
        dawson:
          'Sucht Thomas Dawson aus der Sammlung und bringt ihn unter der Kontrolle eines beliebigen Ermittlers ins Spiel.',
        suspect: {
          question:
            'Welcher Verdächtige ist unter „Mögliche Verdächtige“ unterstrichen? Legt ihn beiseite.',
          brianBurnham: 'Brian Burnham',
          otheraGilman: 'Othera Gilman',
          joyceLittle: 'Joyce Little',
          barnabasMarsh: 'Barnabas Marsh',
          zadokAllen: 'Zadok Allen',
          robertFriendly: 'Robert Friendly',
        },
      },
      unlockedTheEntranceToTheCaves: 'Die Ermittler haben den Zugang zu den Höhlen geöffnet.',
      unlockedTheThirdFloor: 'Die Ermittler haben den dritten Stock geöffnet.',
      unlockedTheFinalDepths: 'Die Ermittler haben die letzten Tiefen geöffnet.',
      lairKey: {
        prompt:
          'Einen Schlüssel ausgeben, um 1 weiteren deiner Hinweise auf das aktuelle Szenenblatt zu legen?',
        none: 'Keinen Schlüssel ausgeben',
      },
      resolution: {
        doNotSpend:
          'Notiert die Erfahrung unter „Nicht ausgegebene Erfahrung“, gebt aber noch nichts davon aus: Der Kampagnenleitfaden sagt euch, wann.',
        oceiros: {
          question: 'Der Ermittlungsleiter entscheidet: Was sagt ihr Oceiros?',
          nothing: 'Du sagst Oceiros gar nichts: ein Älteres-Wesen-Marker für die Kampagne',
          lie: 'Du lügst Oceiros an: ein Tafel-Marker für die Kampagne',
          everything: 'Du erzählst Oceiros alles: ein Kultisten-Marker für die Kampagne',
        },
      },
    },
    intoTheMaelstrom: {
      setup: {
        divingSuits:
          'Jeder Ermittler, der laut Kampagnenlogbuch einen Taucheranzug besitzt, beginnt das Spiel mit der Storyvorteilskarte Taucheranzug in seiner Spielzone. Entfernt die übrigen Taucheranzüge aus dem Spiel.',
      },
      tablet: {
        prompt: 'Du hast versagt: den Flutpegel deines Ortes erhöhen oder 1 Schaden nehmen?',
        flood: 'Flutpegel deines Ortes erhöhen',
        damage: '1 Schaden nehmen',
      },
      soothe: {
        prompt:
          'Du hast den Großen Alten beruhigt: ihn erschöpfen oder 1 Verderben von ihm entfernen?',
        exhaust: 'Ihn erschöpfen',
        doom: '1 Verderben von ihm entfernen',
      },
      lairOfHydraKey: {
        prompt: 'Welchen Schlüssel legst du auf Hydras Reich?',
        black: 'Den schwarzen Schlüssel',
        purple: 'Den violetten Schlüssel',
        white: 'Den weißen Schlüssel',
      },
      lairOfHydraTarget: {
        prompt: 'Welcher erwachte Große Alte nimmt 3 Schaden?',
        dagon: 'Dagon',
        hydra: 'Hydra',
      },
      continue: {
        prompt:
          'Der Ermittlungsleiter entscheidet: für das Ziel des anderen Szenenblatts weiterspielen oder jetzt fliehen (→A1)?',
        continue: 'Für das andere Szenenblatt weiterspielen',
        escape: 'Jetzt fliehen (→A1)',
      },
      agentHarper: {
        prompt: 'Nach Rückblende XIV fragt Agent Harper: Wirst du dich ihr in den Weg stellen?',
        help: 'Hilf Agent Harper, ihre Mission zu beenden: Die Stadt in der Tiefe (II)',
        defy: 'Stell dich gegen Agent Harper: Die Stadt in der Tiefe (III). Entfernt Elina Harper aus jeder Hand, jedem Deck, jedem Ablagestapel und jedem Spielbereich',
      },
    },
  },
  scenarios: {
    thePitOfDespair: 'Die Grube der Verzweiflung',
    theVanishingOfElinaHarper: 'Das Verschwinden der Elina Harper',
    inTooDeep: 'Zu tief drin',
    devilReef: 'Das Teufelsriff',
    horrorInHighGear: 'Der reinste Schrecken',
    aLightInTheFog: 'Ein Licht im Nebel',
    theLairOfDagon: 'In Dagons Reich',
    intoTheMaelstrom: 'In den Mahlstrom hinein',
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
      theTideHasGrownStronger: { yes: 'Die Gezeiten sind stärker geworden.' },
      theTerrorOfDevilReefIsStillAlive: {
        yes: 'Der Schrecken des Teufelsriffs ist noch am Leben.',
      },
      theTerrorOfDevilReefIsDead: { yes: 'Der Schrecken des Teufelsriffs ist tot.' },
      theIdolWasBroughtToTheLighthouse: { yes: 'Der Götze wurde zum Leuchtturm gebracht.' },
      theMantleWasBroughtToTheLighthouse: { yes: 'Der Mantel wurde zum Leuchtturm gebracht.' },
      theHeaddressWasBroughtToTheLighthouse: {
        yes: 'Der Kopfschmuck wurde zum Leuchtturm gebracht.',
      },
      reachedFalconPointBeforeSunrise: {
        yes: 'Die Ermittler haben Falcon Point vor Sonnenaufgang erreicht.',
      },
      reachedFalconPointAfterSunrise: {
        yes: 'Die Ermittler haben Falcon Point nach Sonnenaufgang erreicht.',
      },
      possessAMapOfYhanthlei: { yes: 'Die Ermittler besitzen eine Karte von Y’ha-nthlei.' },
      possessTheKeyToYhanthlei: { yes: 'Die Ermittler besitzen den Schlüssel nach Y’ha-nthlei.' },
      dagonHasAwakened: { yes: 'Dagon ist erwacht.' },
      dagonStillSlumbers: { yes: 'Dagon schläft noch.' },
      theOrdersRitualWasDisrupted: { yes: 'Das Ritual des Ordens wurde unterbrochen.' },
      theGatekeeperHasBeenDefeated: { yes: 'Der Hüter des Tores wurde besiegt.' },
      theGuardianOfYhanthleiIsDispatched: { yes: 'Der Wächter von Y’ha-nthlei wurde beseitigt.' },
      theGatewayRecognizesYouAsItsRightfulKeeper: {
        yes: 'Das Tor nach Y’ha-nthlei erkennt die Ermittler als seine rechtmäßigen Hüter an.',
      },
      escapedYhanthlei: { yes: 'Die Ermittler sind aus Y’ha-nthlei entkommen.' },
      thePlotOfTheDeepOnesWasThwarted: {
        yes: 'Die Verschwörung der Tiefen Wesen wurde vereitelt.',
      },
      theFloodHasBegun: { yes: 'Die Flut hat eingesetzt.' },
      agentHarpersMissionIsComplete: { yes: 'Agent Harpers Mission ist abgeschlossen.' },
      theRichesOfTheDeepAreLostForever: {
        yes: 'Die Reichtümer der Tiefe sind für immer verloren.',
      },
      agentHarpersMissionIsCompleteAtWhatCost: {
        yes: 'Agent Harpers Mission ist abgeschlossen … aber zu welchem Preis?',
      },
      theRichesOfTheDeepAreDestroyedAtWhatCost: {
        yes: 'Die Reichtümer der Tiefe sind zerstört … aber zu welchem Preis?',
      },
      theDeepOnesHaveFloodedTheEarth: { yes: 'Die Tiefen Wesen haben die Erde überflutet.' },
      interludes: {
        'puzzle-pieces': 'Puzzleteile',
        'the-syzygy': 'Das Syzygium',
        'beneath-the-waves': 'Unter den Wellen',
        'hidden-truths': 'Verborgene Wahrheiten',
        'the-innsmouth-conspiracy-epilogue': 'Epilog',
      },
      beneathTheWaves: {
        purpleKey: {
          question:
            'Lag der lila Schlüssel am Ende von „Das Teufelsriff“ auf dem aktuellen Szenenblatt oder hatte ihn ein Ermittler unter Kontrolle?',
          yes: 'Ja: je 2 Erfahrung, ein Kultisten-Marker, der Götze wurde zum Leuchtturm gebracht',
          no: 'Nein',
        },
        whiteKey: {
          question:
            'Lag der weiße Schlüssel am Ende von „Das Teufelsriff“ auf dem aktuellen Szenenblatt oder hatte ihn ein Ermittler unter Kontrolle?',
          yes: 'Ja: je 2 Erfahrung, ein Steintafel-Marker, der Mantel wurde zum Leuchtturm gebracht',
          no: 'Nein',
        },
        blackKey: {
          question:
            'Lag der schwarze Schlüssel am Ende von „Das Teufelsriff“ auf dem aktuellen Szenenblatt oder hatte ihn ein Ermittler unter Kontrolle?',
          yes: 'Ja: je 2 Erfahrung, ein Älteres-Wesen-Marker, der Kopfschmuck wurde zum Leuchtturm gebracht',
          no: 'Nein',
        },
        returnThomasDawson:
          'Legt Thomas Dawson zurück in die Sammlung. Ein Ermittler, der Elina Harper verdient hat, darf sie wieder in sein Deck aufnehmen.',
        spendExperience:
          'Jeder Ermittler darf jetzt die unter „Nicht ausgegebene Erfahrung“ notierte Erfahrung ausgeben.',
      },
      hiddenTruths: {
        relic: {
          question:
            'Befindet sich im Deck eines Ermittlers der Verwitterte Götze, die Maske des Erwachten oder der Kopfschmuck aus Y’ha-nthlei?',
          yes: 'Ja: Das Tor nach Y’ha-nthlei erkennt dich als seinen rechtmäßigen Hüter an',
          no: 'Nein',
        },
        returnThomasDawson:
          'Legt Thomas Dawson zurück in die Sammlung. Ein Ermittler, der Elina Harper verdient hat, darf sie wieder in sein Deck aufnehmen.',
        spendExperience:
          'Jeder Ermittler darf jetzt die unter „Nicht ausgegebene Erfahrung“ notierte Erfahrung ausgeben.',
      },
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
      epilogue: {
        one: 'Lest Epilog 1 im Kampagnenleitfaden.',
        flashbackFifteen:
          'Alle vierzehn Erinnerungen sind wiedererlangt: Lest Rückblende XV im Kampagnenleitfaden. Die schreckliche Wahrheit kommt zu den wiedererlangten Erinnerungen.',
        two: 'Lest Epilog 2 im Kampagnenleitfaden.',
      },
      puzzlePieces: {
        doNotSpend:
          'Notiert auch die Erfahrung aus den Erinnerungen unter „Nicht ausgegebene Erfahrung“, gebt aber noch nichts davon aus: Der Kampagnenleitfaden sagt euch, wann.',
      },
    },
  },
} satisfies CampaignTexts;
