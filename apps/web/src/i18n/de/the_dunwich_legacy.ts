import type { CampaignTexts } from '../index';

/** The Dunwich Legacy's German strings: its name, its scenarios and its log. */
export const theDunwichLegacyTexts = {
  scenario: {
    theDunwichLegacy: {
      pushedIntoTheBeyond: {
        prompt:
          '{{card}}: War unter den 3 abgelegten Karten ein Exemplar der Vorteilskarte, die du ins Deck gemischt hast?',
        copy: 'Ja: Nimm 2 Horror',
        noCopy: 'Nein',
      },
      terrorFromBeyond: {
        prompt:
          '{{card}}: Wähle einen Kartentyp. Jeder Spieler wirft jede Karte dieses Typs auf seiner Hand ab.',
        asset: 'Vorteile',
        event: 'Ereignisse',
        skill: 'Fertigkeiten',
      },
      terrorFromBeyondTwoTypes: {
        prompt:
          '{{card}}: Nicht das erste Exemplar, das in dieser Phase gezogen wurde, also wähle zwei Kartentypen. Jeder Spieler wirft jede Karte dieser Typen auf seiner Hand ab.',
        assetEvent: 'Vorteile und Ereignisse',
        assetSkill: 'Vorteile und Fertigkeiten',
        eventSkill: 'Ereignisse und Fertigkeiten',
      },
      twistOfFate: {
        prompt:
          '{{card}}: Enthülle einen zufälligen Marker aus dem Chaosbeutel. Welchen hast du enthüllt?',
        elderSignOrPositive:
          'Älteres Zeichen, eine positive Zahl oder ein Segens-, Fluch- oder Frostmarker: Nichts passiert',
        otherNumber: 'Eine andere Zahl: Nimm 1 Schaden',
        symbol:
          'Schädel, Kultist, Steintafel, Älteres Wesen oder Automatischer Fehlschlag: Nimm 2 Horror',
      },
    },
    theHouseAlwaysWins: {
      resolution: {
        cheated: {
          question: 'Hat ein Spieler während des Spiels „geschummelt“?',
          yes: 'Ja: für den Rest der Kampagne 1 Älteres-Wesen-Marker in den Chaosbeutel legen',
          no: 'Nein',
        },
        allyHolder:
          'Jemand wurde besiegt, daher weiß die App nicht, wer mit wem gegangen ist. Hat ein Ermittler mit Dr. Francis Morgan unter seiner Kontrolle aufgegeben, wählt Auflösung 2; mit Peter Clover Auflösung 3; sonst Auflösung 1.',
      },
    },
    theMiskatonicMuseum: {
      passageIntoTheVeil: {
        prompt: '{{card}}: Du musst entweder',
        discard: 'Die obersten 5 Karten deines Decks ablegen',
        damage:
          '1 direkten Schaden erleiden und jeder Verbündeten-Vorteilskarte, die du kontrollierst, 1 Schaden zufügen',
      },
      theNecronomicon: {
        prompt: 'Ihr habt das Necronomicon gefunden. Was macht ihr damit?',
        destroy: 'Zerstören: es darf nie in falsche Hände geraten (Auflösung 1)',
        keep: 'Sicher verwahren und gegen die Mächte nutzen, die es beschreibt (Auflösung 2)',
      },
      resolution: {
        allyLeftPlay: {
          question:
            'Hat Harold Walsted oder Adam Lynch das Spiel verlassen? (Im Spiel seinen Steintafel-Marker nur für dieses Szenario hinzufügen: die Antwort hier behält ihn für die Kampagne.)',
          yes: 'Ja: für den Rest der Kampagne 1 Steintafel-Marker in den Chaosbeutel legen',
          no: 'Nein',
        },
      },
    },
    theEssexCountyExpress: {
      resolution: {
        necronomicon: {
          question:
            'Hatte ein besiegter Ermittler Das Necronomicon (Übersetzung von Olaus Wormius) in seinem Deck?',
          yes: 'Ja: Das Necronomicon wurde gestohlen',
          no: 'Nein',
          removeFromDeck:
            'Das Necronomicon (Übersetzung von Olaus Wormius) muss aus dem Deck dieses Ermittlers entfernt werden.',
        },
        henryArmitage: {
          question: 'Hatte ein besiegter Ermittler Dr. Henry Armitage in seinem Deck?',
          yes: 'Ja: Dr. Henry Armitage wurde entführt',
          no: 'Nein',
          removeFromDeck: 'Dr. Henry Armitage muss aus dem Deck dieses Ermittlers entfernt werden.',
        },
        francisMorgan: {
          question: 'Hatte ein besiegter Ermittler Dr. Francis Morgan in seinem Deck?',
          yes: 'Ja: Dr. Francis Morgan wurde entführt',
          no: 'Nein',
          removeFromDeck: 'Dr. Francis Morgan muss aus dem Deck dieses Ermittlers entfernt werden.',
        },
        warrenRice: {
          question: 'Hatte ein besiegter Ermittler Professor Warren Rice in seinem Deck?',
          yes: 'Ja: Professor Warren Rice wurde entführt',
          no: 'Nein',
          removeFromDeck:
            'Professor Warren Rice muss aus dem Deck dieses Ermittlers entfernt werden.',
        },
      },
    },
    bloodOnTheAltar: {
      necronomicon: {
        prompt: 'Ist Das Necronomicon (Übersetzung von Olaus Wormius) im Spiel?',
        inPlay: 'Ja: Silas Bishop wird wiederhergestellt (Auflösung 2)',
        notInPlay: 'Nein: Silas Bishop wird gebannt (Auflösung 3)',
      },
      kidnappedAlly: {
        prompt:
          'Ist ein Verbündeter von euch unter den möglichen Opfern (durch „Kidnapped!“), oder ist ein „Kidnapped!“ an diese Agenda angehängt?',
        noAlly: 'Nein: die App legt ein mögliches Opfer zufällig unter das Agendadeck',
        noAllyTooFew: 'Nein: es gibt zu wenige mögliche Opfer, also wird keines daruntergelegt',
        byHand:
          'Ja: den erzwungenen Effekt von „Kidnapped!“ abhandeln, eure Verbündeten unter den möglichen Opfern mitzählen und von Hand zufällig wählen. Ein gewähltes Opfer aus der App (Zebulon, Earl oder ein entführter Verbündeter) in der App vom Stapel „Mögliche Opfer“ nach „Unter dem Agendadeck“ verschieben, damit die Auflösung es notiert',
      },
      resolution: {
        removeTheSacrificed:
          'Jede Karte, die unter „An Yog-Sothoth geopfert“ notiert ist, aus den Decks aller Ermittler entfernen: Sie dürfen für den Rest der Kampagne in kein Deck mehr aufgenommen werden. Einen eigenen einzigartigen Verbündeten, der unter dem Agendadeck lag, ebenfalls notieren.',
        necronomicon: {
          question:
            'Hatte ein besiegter Ermittler Das Necronomicon (Übersetzung von Olaus Wormius) in seinem Deck?',
          yes: 'Ja: Das Necronomicon wurde gestohlen',
          no: 'Nein',
          removeFromDeck:
            'Das Necronomicon (Übersetzung von Olaus Wormius) muss aus dem Deck dieses Ermittlers entfernt werden.',
        },
      },
    },
    undimensionedAndUnseen: {
      setup: {
        townsfolk: 'In Dunwich herrscht Panik. Was tust du?',
        calm: 'Du versuchst die Dorfbewohner zu beruhigen, um mehr zu erfahren.',
        warn: 'Du versuchst die Dorfbewohner zu warnen, damit sie den Ort verlassen.',
        powder:
          'Ein Ermittler mit dem Pulver von Ibn-Ghazi im Deck darf sein Deck danach durchsuchen und es ins Spiel bringen.',
        weakness:
          'Jeder Ermittler durchsucht die Sammlung nach einer zufälligen Wahnsinns-, Verletzungs- oder Pakt-Grundschwäche und fügt sie für den Rest der Kampagne seinem Deck hinzu.',
      },
      toweringBeasts: {
        prompt: 'Hängt die Karte an der Brut von Yog-Sothoth an deinem Ort?',
        here: 'Ja: nimm 1 Schaden',
        elsewhere: 'Nein: sie hängt an einer Brut an einem anderen Ort',
      },
      creaturesTracks: {
        prompt: 'Was tust du?',
        horror: 'Nimm 2 Horror',
        spawn: 'Eine beiseitegelegte Brut von Yog-Sothoth erscheint an einem zufälligen Ort',
      },
      resolution: {
        removePowder:
          'Falls das Deck eines Ermittlers die Karte Pulver von Ibn-Ghazi enthält, wird sie aus dem Deck dieses Ermittlers entfernt.',
      },
    },
    whereDoomAwaits: {
      setup: {
        naomiOneClue:
          'Naomi steht hinter euch: Der Ermittlungsleiter erhält 1 Hinweis aus dem Vorrat.',
        naomiTwoClues:
          'Naomi steht hinter euch: Der Ermittlungsleiter erhält 2 Hinweise aus dem Vorrat.',
      },
    },
    lostInTimeAndSpace: {
      tearThroughSpace: {
        prompt:
          'Die Runde endet: 1 Verderben auf den Riss durch den Raum platzieren oder ihn ablegen?',
        doom: '1 Verderben darauf platzieren',
        discard: 'Ablegen: Wer dort ist, bewegt sich auf Eine andere Dimension',
      },
      dimensionalDoorway: {
        prompt:
          'Dein Zug endet im Tor zwischen den Dimensionen: 2 Ressourcen ausgeben oder es fortmischen?',
        resources: '2 Ressourcen ausgeben',
        shuffle:
          'In das Begegnungsdeck mischen: Wer dort ist, bewegt sich auf Eine andere Dimension',
      },
    },
    returnToBloodOnTheAltar: {
      setup: {
        hiredGun:
          'Die O’Bannion-Gang hat mit den Ermittlern ein Hühnchen zu rupfen: Lasst einen beiseitegelegten Angeheuerten Revolverhelden an einem Ort erscheinen, der nicht mit dem Dorfanger verbunden ist (eure Wahl). Der andere ist schon in das Begegnungsdeck gemischt.',
      },
    },
    returnToWhereDoomAwaits: {
      setup: {
        naomi:
          'Naomi steht hinter den Ermittlern: Der leitende Ermittler darf einen Ermittler wählen, der die beiseitegelegte Unterstützungskarte Naomi O’Bannion seinem Deck hinzufügt (sie zählt nicht zur Deckgröße). Nehmt sie dann aus den beiseitegelegten Karten.',
      },
    },
    returnToLostInTimeAndSpace: {
      toweringLuminosity: {
        prompt: 'Turmhohes Leuchten: 1 Verderben darauf platzieren oder 2 Schaden nehmen?',
        doom: '1 Verderben darauf platzieren',
        damage: '2 Schaden nehmen',
        afterFailing:
          'Du hast beim Turmhohen Leuchten eine Probe nicht bestanden: 1 Hinweis darauf umdrehen oder es ablegen?',
        flip: '1 Hinweis darauf auf die Verderbensseite drehen',
        discard: 'Ablegen: Wer dort ist, verlässt es mit ihm',
      },
      unstableVortex: {
        prompt:
          'Dein Zug endet im Instabilen Wirbel: die oberste Begegnungskarte ziehen oder ihn fortmischen?',
        draw: 'Die oberste Begegnungskarte ziehen',
        shuffle: 'In das Begegnungsdeck mischen: Wer dort ist, verlässt ihn mit ihm',
      },
    },
  },
  scenarios: {
    extracurricularActivity: 'Aktivitäten außerhalb des Lehrplans',
    theHouseAlwaysWins: 'Das Haus gewinnt immer',
    theMiskatonicMuseum: 'Das Miskatonic-Museum',
    theEssexCountyExpress: 'Der Essex-County-Express',
    bloodOnTheAltar: 'Blut auf dem Altar',
    undimensionedAndUnseen: 'Gestaltlos und unsichtbar',
    whereDoomAwaits: 'Wo das Verderben wartet',
    lostInTimeAndSpace: 'Verloren in Zeit und Raum',
    returnToExtracurricularActivity: 'Rückkehr zu: Aktivitäten außerhalb des Lehrplans',
    returnToTheHouseAlwaysWins: 'Rückkehr zu: Das Haus gewinnt immer',
    returnToTheMiskatonicMuseum: 'Rückkehr zu: Das Miskatonic-Museum',
    returnToTheEssexCountyExpress: 'Rückkehr zu: Der Essex-County-Express',
    returnToBloodOnTheAltar: 'Rückkehr zu: Blut auf dem Altar',
    returnToUndimensionedAndUnseen: 'Rückkehr zu: Gestaltlos und unsichtbar',
    returnToWhereDoomAwaits: 'Rückkehr zu: Wo das Verderben wartet',
    returnToLostInTimeAndSpace: 'Rückkehr zu: Verloren in Zeit und Raum',
  },
  campaigns: {
    theDunwichLegacy: 'Das Vermächtnis von Dunwich',
    returnToTheDunwichLegacy: 'Rückkehr zu: Das Vermächtnis von Dunwich',
  },
  // The campaign notes in our own words, not the campaign guide's.
  story: {
    theDunwichLegacy: {
      epilogueOne:
        'Ihr gewinnt die Kampagne. Ihr habt die Dorfbewohner beruhigt: Lest Epilog 1 im Kampagnenleitfaden.',
      epilogueTwo:
        'Ihr gewinnt die Kampagne. Ihr habt die Dorfbewohner nicht beruhigt: Lest Epilog 2 im Kampagnenleitfaden.',
      interludes: {
        'dunwich-prologue': 'Prolog',
        'the-survivors': 'Die Überlebenden',
        'armitages-fate': 'Armitages Schicksal',
      },
      prologue: {
        question: 'Nach welchem vermissten Professor sucht ihr zuerst?',
        rice: 'Professor Warren Rice, an der Miskatonic Universität: zuerst Aktivitäten außerhalb des Lehrplans',
        morgan: 'Dr. Francis Morgan, im Clover Club: zuerst Das Haus gewinnt immer',
      },
      warrenRiceKidnapped: { yes: 'Professor Warren Rice wurde entführt.' },
      rescuedWarrenRice: { yes: 'Ihr habt Professor Warren Rice gerettet.' },
      studentsWereRescued: { yes: 'Die Studenten wurden gerettet.' },
      experimentWasDefeated: { yes: 'Das Experiment wurde besiegt.' },
      failedToSaveTheStudents: { yes: 'Ihr konntet die Studenten nicht retten.' },
      unconsciousForSeveralHours: { yes: 'Ihr wart mehrere Stunden bewusstlos.' },
      oBannionGangHasABoneToPick: {
        yes: 'Die O’Bannion-Gang hat mit euch noch eine Rechnung offen.',
      },
      francisMorganKidnapped: { yes: 'Dr. Francis Morgan wurde entführt.' },
      rescuedFrancisMorgan: { yes: 'Ihr habt Dr. Francis Morgan gerettet.' },
      henryArmitageKidnapped: { yes: 'Dr. Henry Armitage wurde entführt.' },
      rescuedHenryArmitage: { yes: 'Ihr habt Dr. Henry Armitage gerettet.' },
      failedToRecoverTheNecronomicon: { yes: 'Ihr konntet das Necronomicon nicht zurückholen.' },
      destroyedTheNecronomicon: { yes: 'Ihr habt das Necronomicon zerstört.' },
      tookCustodyOfTheNecronomicon: { yes: 'Ihr habt das Necronomicon an euch genommen.' },
      necronomiconWasStolen: { yes: 'Das Necronomicon wurde gestohlen.' },
      investigatorsWereDelayed: { yes: 'Ihr wurdet auf dem Weg nach Dunwich aufgehalten.' },
      naomiHasTheInvestigatorsBack: { yes: 'Naomi steht hinter euch.' },
      ritualWasCompleted: { yes: 'Das Ritual wurde vollzogen.' },
      putSilasBishopOutOfHisMisery: { yes: 'Ihr habt Silas Bishop von seinem Elend erlöst.' },
      restoredSilasBishop: { yes: 'Ihr habt Silas Bishop wiederhergestellt.' },
      banishedSilasBishop: { yes: 'Ihr habt Silas Bishop gebannt.' },
      henryArmitageSurvived: {
        yes: 'Dr. Henry Armitage hat Das Vermächtnis von Dunwich überlebt.',
      },
      warrenRiceSurvived: {
        yes: 'Professor Warren Rice hat Das Vermächtnis von Dunwich überlebt.',
      },
      francisMorganSurvived: {
        yes: 'Dr. Francis Morgan hat Das Vermächtnis von Dunwich überlebt.',
      },
      zebulonWhateleySurvived: {
        yes: 'Zebulon Whateley hat Das Vermächtnis von Dunwich überlebt.',
      },
      earlSawyerSurvived: { yes: 'Earl Sawyer hat Das Vermächtnis von Dunwich überlebt.' },
      calmedTheTownsfolk: { yes: 'Ihr habt die Dorfbewohner beruhigt.' },
      warnedTheTownsfolk: { yes: 'Ihr habt die Dorfbewohner gewarnt.' },
      investigatorsEnteredTheGate: { yes: 'Ihr habt das Tor betreten.' },
      investigatorsClosedTheTear: { yes: 'Ihr habt den Riss in der Realität geschlossen.' },
      yogSothothFled: { yes: 'Yog-Sothoth ist in eine andere Dimension geflohen.' },
      yogSothothBecameOneWithAllReality: {
        yes: 'Yog-Sothoth hat die Grenze zwischen den Welten niedergerissen und ist eins mit der gesamten Realität geworden.',
      },
      noBroodEscapedIntoTheWild: { yes: 'Keine Brut ist in die Wildnis entkommen.' },
      sacrificedToYogSothoth: 'An Yog-Sothoth geopfert',
      broodEscapedIntoTheWild: 'In die Wildnis entkommene Bruten',
    },
  },
} satisfies CampaignTexts;
