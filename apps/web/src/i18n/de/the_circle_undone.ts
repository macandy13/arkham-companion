import type { CampaignTexts } from '../index';

/** The Circle Undone's German strings: its name, its scenarios and the steps done by hand, with the card names of the German printing (ArkhamDB's German card data). */
export const theCircleUndoneTexts = {
  scenario: {
    disappearanceAtTheTwilightEstate: {
      billiardsRoom: {
        prompt: '{{card}}: entweder',
        asset: 'Lege eine Vorteilskarte ab, die du kontrollierst',
        damage: 'Erleide 1 Schaden',
      },
      setup: {
        missingPersons:
          'Jeder Spieler baut seine vermisste Person auf, wie es die Rückseite ihrer Karte sagt: In den Startraum ziehen, das Begegnungsdeck nach den genannten Karten durchsuchen und sie ins Spiel bringen, die Ressourcen nehmen. Die gelisteten Karten liegen in deinem Spielbereich und auf der Hand; du hast kein Deck.',
        noWayOut:
          'Kein Ausweg: Es gibt keine positive Auflösung. Ignoriere alles, was dich Karten ziehen oder dein Deck benutzen ließe, und entferne jede Spielerkarte aus dem Spiel, die abgelegt würde.',
      },
      resolution: {
        piecesOfEvidence:
          'Schreibe ins Kampagnenlogbuch: „X Beweisstücke wurden zurückgelassen“, wobei X die Anzahl der Hinweise auf Szene 1a, Das Verschwinden, ist.',
        fates:
          'Schreibe das Schicksal jeder vermissten Person, wie es die Rückseite der Agenda festgehalten hat, neben ihr Profil unter Vermisste Personen. Streiche jene, die niemand gespielt hat.',
      },
    },
    theWitchingHour: {
      resolution: {
        nightHowls:
          'Falls „Heulen in der Nacht“ vorgerückt ist: Jeder dadurch besiegte Ermittler fügt seinem Deck eine zufällige Basis-Schwäche mit Omen oder Fluch hinzu oder erleidet 1 mentales Trauma, falls er das nicht kann.',
        upgradeDecks: 'Jeder Ermittler gibt Erfahrung für Verbesserungen seines Decks aus.',
      },
    },
    returnToTheWitchingHour: {
      setup: {
        devourerWoods:
          'Ihr dürft auch die vier Wälder von Arkham aus „Rückkehr zu: Der Verschlinger aus der Tiefe“ beiseitelegen, falls eure Sammlung sie enthält.',
        withDevourerWoods: 'Ebenfalls beiseitelegen.',
        withoutDevourerWoods: 'Ohne sie spielen.',
      },
    },
    atDeathsDoorstep: {
      trophyRoom: {
        prompt: '{{card}}: entweder',
        resources: 'Erhalte 2 Ressourcen',
        clue: 'Gib 2 Ressourcen aus, um 1 Hinweis zu erhalten',
      },
      setup: {
        missingPersons:
          'Sieh im Kampagnenlogbuch unter „Vermisste Personen“ nach. Lege 6 Hinweise auf die Eingangshalle, falls Gavriella Mizrahs Profil nicht durchgestrichen ist, auf das Arbeitszimmer für Jerome Davids, auf das Billardzimmer für Valentino Rivas und auf den Balkon für Penny White. Entferne dann so gleichmäßig wie möglich so viele dieser Hinweise, wie Beweisstücke zurückgelassen wurden.',
      },
      resolution: {
        overTheThreshold:
          'Falls „Über die Schwelle“ vorgerückt ist: Jeder Ermittler, der nicht aufgegeben hatte, erleidet 1 körperliches Trauma.',
        upgradeDecks: 'Jeder Ermittler gibt Erfahrung für Verbesserungen seines Decks aus.',
      },
    },
    theSecretName: {
      joeMazurewiczsRoom: {
        prompt: '{{card}}: entweder',
        horror: 'Erleide 1 Horror',
        asset: 'Lege eine Vorteilskarte ab, die du kontrollierst',
      },
      frankElwoodsRoom: {
        prompt: '{{card}}: entweder',
        clue: 'Lege 1 deiner Hinweise darauf',
        doom: 'Lege 1 Verderben auf die aktuelle Agenda',
      },
      resolution: {
        upgradeDecks: 'Jeder Ermittler gibt Erfahrung für Verbesserungen seines Decks aus.',
        theBlackBook:
          'Ein beliebiger Ermittler darf Das Schwarze Buch in sein Deck aufnehmen; es zählt nicht zur Deckgröße. Wählt ihn aus, oder nehmt Das Schwarze Buch und den Totenkopf-Marker aus der Liste, wenn es niemand will.',
        familiarAndWitch:
          'Wurde Brown Jenkin mindestens einmal besiegt, erhält jeder Ermittler 1 Bonus-Erfahrung. Dasselbe gilt für Nahab.',
      },
    },
    theWagesOfSin: {
      resolution: {
        upgradeDecks: 'Jeder Ermittler gibt Erfahrung für Verbesserungen seines Decks aus.',
      },
    },
    returnToTheWagesOfSin: {
      resolution: {
        erynn:
          'Ein beliebiger Ermittler darf Erynn MacAoidh in sein Deck aufnehmen; sie zählt nicht zur Deckgröße. Wählt ihn aus, oder nehmt Erynn MacAoidh aus der Liste, wenn sie niemand will.',
      },
    },
    forTheGreaterGood: {
      resolution: {
        upgradeDecks: 'Jeder Ermittler gibt Erfahrung für Verbesserungen seines Decks aus.',
        thePuzzleBox:
          'Ein beliebiger Ermittler darf die Rätselkiste in sein Deck aufnehmen; sie zählt nicht zur Deckgröße. Wählt ihn aus, oder nehmt die Rätselkiste aus der Liste, wenn sie niemand will.',
      },
    },
    unionAndDisillusion: {
      forbiddingShore: {
        prompt: '{{card}}: entweder',
        action: 'Verliere 1 Aktion',
        resources: 'Verliere 2 Ressourcen',
      },
      setup: {
        missingPersons:
          'Prüft „Vermisste Personen“ im Kampagnenlogbuch. Entfernt für jede vermisste Person, deren Profil durchgestrichen ist, ihre Story-Unterstützung und ihre Schicksalskarte aus dem Spiel. Legt die Schicksalskarte jeder anderen unter die Szenario-Übersichtskarte.',
      },
      resolution: {
        isSanfordGood: {
          question:
            'Anette fragt, ob ihr glaubt, dass Carl Sanford diese Macht zum Guten nutzen wird.',
          yes: '„Ja.“ (Auflösung 2)',
          no: '„Nein.“ (Auflösung 3)',
        },
        removeCultistTokens:
          'Falls Akt 3, Jenseits des Nebels (v. II), vorgerückt ist: Entfernt jeden [cultist]-Marker für den Rest der Kampagne aus dem Chaosbeutel.',
        removePuzzleBox:
          'Enthält das Deck eines Ermittlers die Rätselkiste, entfernt sie aus diesem Deck.',
        missingPersons:
          'Prüft „Vermisste Personen“ im Kampagnenlogbuch. Notiert für jede vermisste Person, die im Nebel verschwunden ist, deren Spur ihr folgt und die die Insel lebend verlassen hat, neben ihrem Profil, dass sie lebt; ein beliebiger Ermittler darf ihre Story-Unterstützung in sein Deck aufnehmen (sie zählt nicht zur Deckgröße). Notiert jede andere, die im Spiel war, als tot.',
        upgradeDecks: 'Jeder Ermittler gibt Erfahrung für Verbesserungen seines Decks aus.',
      },
    },
    beforeTheBlackThrone: {
      whatMustBeDone: {
        prompt: 'Was getan werden muss: Die Ermittler dürfen wählen',
        pipers: 'Sich dem Tanz der Pfeifer anschließen (Auflösung 2)',
        barrier: 'Eine Barriere gegen Azathoth weben (Auflösung 3)',
        blackBook: 'Keines davon: zum Schwarzen Buch (Auflösung 4)',
        incantation: 'Azathoth mit der Beschwörung und den Schnitzereien binden (Auflösung 6)',
      },
      setup: {
        emptySpace:
          'Legt auf jeden leeren Raum der Karte eine verdeckte Karte vom Deck des leitenden Ermittlers.',
        pathWinds:
          'Legt für jeden Strich neben „Der Weg windet sich vor euch“ im Kampagnenlogbuch 1 Ressource auf die Szenario-Übersichtskarte.',
      },
      resolution: {
        finalChoice: {
          question:
            'Keziahs Schwarzes Buch bietet einen Ausweg: Unterschreibt es mit eurem Blut und nehmt einen neuen geheimen Namen an. Die Ermittler müssen entscheiden:',
          sign: '„Es muss getan werden.“ (Das verdammt euch.)',
          refuse: '„Ich weigere mich!“ (Das verdammt das Universum.)',
        },
        upgradeDecks: 'Jeder Ermittler gibt Erfahrung für Verbesserungen seines Decks aus.',
      },
    },
    returnToBeforeTheBlackThrone: {
      setup: {
        nightgauntSteeds:
          'Die Ermittler dürfen 2 Ressourcen von der Szenario-Übersichtskarte entfernen, damit jeder Ermittler das Spiel mit einem Dunkeldürrer-Reittier im Spiel beginnt. Entfernt jedes übrige Dunkeldürrer-Reittier aus dem Spiel.',
      },
    },
    returnToUnionAndDisillusion: {
      resolution: {
        keziahsOffer: {
          question: 'Keziah bietet euch Macht und Unsterblichkeit an. Was tut ihr?',
          accept: 'Tretet vor und nehmt Keziahs Angebot an. (Auflösung 9)',
          escape: 'Flieht mit Sanford und der Loge. (Auflösung 10)',
        },
      },
    },
    inTheClutchesOfChaos: {
      toilAndTrouble: {
        prompt: '{{card}}: Du musst entweder',
        revelation:
          'Die Enthüllungsfähigkeit der obersten Macht-Verratskarte im Begegnungs-Ablagestapel abhandeln',
        incursion: 'Einen Durchbruch an deinem Ort abhandeln',
      },
      resolution: {
        anettesFate: {
          question:
            'Anette Mason ist frei von dem Geist, der sie besessen hat. Die Ermittler müssen sich entscheiden:',
          alone: '„Ihr habt genug Schaden angerichtet. Ab hier übernehmen wir.“',
          askForHelp: '„Wir brauchen eure Hilfe, um das in Ordnung zu bringen.“',
          underArrest:
            '„Ihr seid verhaftet.“ (Nur wenn ein Ermittler das Merkmal Detektiv, Polizei oder Behörde hat.)',
          learnSpells:
            '„Dann bring mir bei, stärker zu werden.“ (Nur wenn ein Ermittler das Merkmal Zauberer, Miskatonic oder Gelehrter hat.)',
        },
        sanfordsFate: {
          question: 'Carl Sanford ist besiegt. Die Ermittler müssen sich entscheiden:',
          alone: '„Ihr habt genug Schaden angerichtet. Ab hier übernehmen wir.“',
          askForHelp: '„Wir brauchen eure Hilfe, um das in Ordnung zu bringen.“',
          underArrest:
            '„Ihr seid verhaftet.“ (Nur wenn ein Ermittler das Merkmal Detektiv, Polizei oder Behörde hat.)',
          seizeControl:
            '„Ihr verdient es nicht, uns zu führen.“ (Nur wenn ein Ermittler das Merkmal Zauberer, Silberloge der Dämmerung oder Kultist hat.)',
        },
      },
    },
  },
  scenarios: {
    disappearanceAtTheTwilightEstate: 'Die Vermissten vom Anwesen der Dämmerung',
    theWitchingHour: 'Hexenstunde',
    atDeathsDoorstep: 'Auf der Schwelle des Todes',
    theSecretName: 'Der geheime Name',
    theWagesOfSin: 'Der Sünde Lohn',
    forTheGreaterGood: 'Für das große Ganze',
    unionAndDisillusion: 'Einheit und Ernüchterung',
    inTheClutchesOfChaos: 'In den Fängen des Chaos',
    beforeTheBlackThrone: 'Vor dem Schwarzen Thron',
    returnToDisappearanceAtTheTwilightEstate:
      'Rückkehr zu: Die Vermissten vom Anwesen der Dämmerung',
    returnToTheWitchingHour: 'Rückkehr zu: Hexenstunde',
    returnToAtDeathsDoorstep: 'Rückkehr zu: Auf der Schwelle des Todes',
    returnToTheSecretName: 'Rückkehr zu: Der geheime Name',
    returnToTheWagesOfSin: 'Rückkehr zu: Der Sünde Lohn',
    returnToForTheGreaterGood: 'Rückkehr zu: Für das große Ganze',
    returnToUnionAndDisillusion: 'Rückkehr zu: Einheit und Ernüchterung',
    returnToInTheClutchesOfChaos: 'Rückkehr zu: In den Fängen des Chaos',
    returnToBeforeTheBlackThrone: 'Rückkehr zu: Vor dem Schwarzen Thron',
  },
  campaigns: {
    theCircleUndone: 'Der gebrochene Kreis',
    returnToTheCircleUndone: 'Rückkehr zu: Der gebrochene Kreis',
  },
  story: {
    theCircleUndone: {
      interludes: {
        'your-fate': 'Die Tarot-Lesung',
        'the-price-of-progress': 'Der Preis des Fortschritts',
        'tell-the-lodge': 'Die Loge fragt nach den Hexen',
        'the-inner-circle': 'Der Innere Kreis',
        'twist-of-fate': 'Schicksalswende',
        'the-point-of-no-return': 'Kein Zurück',
      },
      yourFate: {
        question:
          'Anna Kaslow hat dein Schicksal in den Karten gelesen. Der Ermittlungsleiter muss entscheiden:',
        accept: '„Was kann ich tun, um diesem Schicksal zu entgehen?“ (Schicksal annehmen)',
        reject: '„Das ist Unsinn.“ (Schicksal ablehnen)',
        addTarot:
          'Beide Karten bekommt der Ermittlungsleiter: Wähle ihn für beide. Bevor er seine Starthand für Hexenstunde zieht, fügt er Der Turm • XVI und Ass der Stäbe seinem Deck hinzu, falls er sie hat. Sie zählen nicht zur Deckgröße.',
      },
      priceOfProgress: {
        whereIsJosef: 'Wo ist Josef Meiger?',
        victoryDisplay: 'In der Siegpunktzone.',
        beneathEntryHall: 'Unter der Eingangshalle.',
        neither: 'Weder noch.',
        compareSilverTwilight:
          'Vergleicht die Anzahl der Gegner mit dem Merkmal Silberloge der Dämmerung in der Siegpunktzone und unter der Eingangshalle:',
        moreInVictoryDisplay: 'Mehr in der Siegpunktzone.',
        equal: 'Gleich viele an beiden Orten.',
        moreBeneathEntryHall: 'Mehr unter der Eingangshalle.',
        lodge:
          'Carl Sanford bietet euch einen Platz in der Silberloge der Dämmerung an. Die Ermittler müssen entscheiden:',
        refuse: '„Ich weigere mich, Teil davon zu sein.“',
        agree: '„Einverstanden.“',
        lie: '„Einverstanden.“ (Ihr lügt.)',
      },
      tellTheLodge: {
        question:
          'Carl Sanford fragt, ob die Kreatur mit etwas zusammenhängen könnte, das ihr gesehen habt. Die Ermittler müssen entscheiden:',
        tell: 'Erzählt der Loge von den Hexen im Wald.',
        lie: 'Sagt ihm, dass ihr keinen Zusammenhang kennt. (Ihr lügt.)',
      },
      innerCircle: {
        question:
          'Carl Sanford will die Beweise sehen, die ihr gefunden habt. Die Ermittler müssen entscheiden:',
        give: 'Gebt Mr. Sanford alles, was ihr gefunden habt.',
        lie: 'Sagt ihm, dass ihr nichts vorzuweisen habt. (Ihr lügt.)',
      },
      twistOfFate: {
        upgradeDecks: 'Jeder Ermittler gibt Erfahrung für Verbesserungen seines Decks aus.',
      },
      pointOfNoReturn: {
        question:
          'Es gibt kein Zurück: Ihr werdet eure Meinung später nicht mehr ändern können. Die Ermittler müssen entscheiden:',
        help: '„Wir müssen helfen, das Ritual der Loge zu vollenden.“',
        stop: '„Wir müssen das Ritual der Loge aufhalten.“',
      },
      acceptedYourFate: { yes: 'Ihr habt euer Schicksal angenommen.' },
      rejectedYourFate: { yes: 'Ihr habt euer Schicksal abgelehnt.' },
      witchesSpellWasBroken: {
        yes: 'Der Zauber der Hexen wurde gebrochen.',
        no: 'Der Zauber der Hexen wurde gewirkt.',
      },
      erynnWantsToMeet: { yes: 'Erynn möchte euch treffen.' },
      escapedTheSpectralRealm: { yes: 'Die Ermittler sind dem Geisterreich entkommen.' },
      learnedNothingOfTheLodgesSchemes: {
        yes: 'Die Ermittler haben nichts über die Pläne der Loge erfahren.',
      },
      neverSeenOrHeardFromAgain: {
        yes: 'Von den Ermittlern hat man nie wieder etwas gesehen oder gehört.',
      },
      josefDisappearedIntoTheMist: { yes: 'Josef ist im Nebel verschwunden.' },
      rescuedJosef: { yes: 'Die Ermittler haben Josef gerettet.' },
      josefIsAlive: { yes: 'Josef ist wohlauf.' },
      enemiesOfTheLodge: { yes: 'Die Ermittler sind Feinde der Loge.' },
      membersOfTheLodge: { yes: 'Die Ermittler sind Mitglieder der Loge.' },
      deceivingTheLodge: { yes: 'Die Ermittler täuschen die Loge.' },
      toldTheLodgeAboutTheCoven: { yes: 'Die Ermittler haben der Loge vom Hexenzirkel erzählt.' },
      hidTheirKnowledgeOfTheCoven: {
        yes: 'Die Ermittler haben ihr Wissen über den Hexenzirkel verborgen.',
      },
      survivedTheWatchersEmbrace: {
        yes: 'Die Ermittler haben die Umarmung des Wächters überlebt.',
      },
      erynnJoinedTheInvestigators: { yes: 'Erynn hat sich den Ermittlern angeschlossen.' },
      guardianOfTheTrapEmerged: { yes: 'Der Wächter der Falle ist hervorgekommen.' },
      guardianOfTheTrapEmergedAndWasDefeated: {
        yes: 'Der Wächter der Falle ist hervorgekommen und wurde besiegt.',
      },
      discoveredHowToOpenThePuzzleBox: {
        yes: 'Die Ermittler haben herausgefunden, wie man die Rätselkiste öffnet.',
      },
      inductedIntoTheInnerCircle: {
        yes: 'Die Ermittler wurden in den Inneren Kreis aufgenommen.',
      },
      keptTheirMementosHidden: { yes: 'Die Ermittler haben ihre Andenken versteckt gehalten.' },
      sidedWithTheLodge: { yes: 'Die Ermittler haben sich auf die Seite der Loge gestellt.' },
      sidedWithTheCoven: {
        yes: 'Die Ermittler haben sich auf die Seite des Hexenzirkels gestellt.',
      },
      trueWorkOfTheLodgeHasBegun: {
        yes: 'Das wahre Werk der Silberloge der Dämmerung hat begonnen.',
      },
      carlSanfordPossessesTheSecretsOfTheUniverse: {
        yes: 'Carl Sanford besitzt die Geheimnisse des Universums.',
      },
      anetteMasonIsPossessedByEvil: { yes: 'Anette Mason ist vom Bösen besessen.' },
      covenOfKeziahHoldsTheWorldInItsGrasp: {
        yes: 'Der Hexenzirkel von Keziah hält die Welt in seinem Griff.',
      },
      continuedAlone: { yes: 'Die Ermittler haben allein weitergemacht.' },
      askedAnetteForAssistance: { yes: 'Die Ermittler haben Anette um Hilfe gebeten.' },
      arrestedAnette: { yes: 'Die Ermittler haben Anette verhaftet.' },
      anetteTaughtYouTheSpellsOfOld: { yes: 'Anette hat euch die Zauber von einst gelehrt.' },
      askedSanfordForAssistance: { yes: 'Die Ermittler haben Sanford um Hilfe gebeten.' },
      arrestedSanford: { yes: 'Die Ermittler haben Sanford verhaftet.' },
      assumedControlOfTheSilverTwilightLodge: {
        yes: 'Die Ermittler haben die Kontrolle über die Silberloge der Dämmerung übernommen.',
      },
      doomDrawsEverCloser: { yes: 'Das Verderben rückt immer näher.' },
      azathothDevouredTheUniverse: { yes: 'Azathoth hat das Universum verschlungen.' },
      azathothSlumbers: { yes: 'Azathoth schlummert … vorerst.' },
      leadInvestigatorJoinedThePipers: {
        yes: 'Der leitende Ermittler hat sich den Pfeifern Azathoths angeschlossen.',
      },
      signedTheBlackBook: { yes: 'Die Ermittler haben das Schwarze Buch Azathoths unterzeichnet.' },
      mementosDiscovered: 'Entdeckte Andenken',
      hereticsUnleashed: 'Auf Arkham losgelassene Häretiker',
      pathWindsBeforeYou: 'Der Weg windet sich vor euch',
    },
    returnToTheCircleUndone: {
      twistOfFate: {
        spellsOfOld:
          'Jeder Ermittler darf eine grundlegende Schwäche mit dem Merkmal Pakt, Fluch, Omen oder Silberloge der Dämmerung seiner Wahl in sein Deck aufnehmen. Wer das tut, erhält 4 Bonuserfahrung, die er nur für Zauber-, Ritual-, Zauberer- oder Hexe-Karten ausgeben darf.',
        controlOfTheLodge:
          'Jeder Ermittler beginnt das nächste Szenario mit 2 zusätzlichen Ressourcen und 2 zusätzlichen Karten auf der Starthand.',
      },
    },
  },
} satisfies CampaignTexts;
