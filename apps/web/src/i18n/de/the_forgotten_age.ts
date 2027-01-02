import type { CampaignTexts } from '../index';

/**
 * The Forgotten Age's German strings: its name, its scenarios, the steps done by hand and its
 * log. Card, scenario and campaign names are the German printing's, as ArkhamDB's German card
 * data gives them.
 */
export const theForgottenAgeTexts = {
  scenario: {
    theForgottenAge: {
      lowOnSupplies: {
        prompt: '{{card}}: Du musst entscheiden',
        resources: 'Jeder Ermittler verliert 2 Ressourcen',
        damage: 'Jeder Ermittler erleidet 1 Schaden',
        asset: 'Jeder Ermittler wählt eine Vorteilskarte, die er kontrolliert, und wirft sie ab',
      },
      ancestralFear: {
        prompt: '{{card}}: Du musst entweder',
        doom: 'Lege 1 Verderben auf deinen Ort und wirf Ancestral Fear ab',
        victory: 'Lege Ancestral Fear in die Siegpunktanzeige',
      },
      serpentsCall: {
        prompt: '{{card}}: Du musst entweder',
        poisoned:
          'Bringe eine beiseitegelegte Schwäche Poisoned in deinen Bedrohungsbereich ins Spiel',
        draw: 'Ziehe die obersten 2 Karten des Begegnungsdecks',
      },
      aTearInTime: {
        prompt: '{{card}}: Für diesen Punkt, um den du versagt hast, musst du entweder',
        action: '1 Aktion verlieren',
        horror: '1 Horror nehmen',
      },
      lostInTime: {
        prompt: '{{card}}: Kontrollierst du eine Nicht-Story-Vorteilskarte?',
        asset:
          'Mische eine Nicht-Story-Vorteilskarte, die du kontrollierst, in dein Deck und verschiebe ihren Schaden und Horror auf dich',
        hand: 'Du kontrollierst keine: Wähle 3 Karten aus deiner Hand und lege sie ab',
      },
      snakeBite: {
        prompt: '{{card}}: Du musst entweder',
        ally: 'Füge einer Verbündeten-Vorteilskarte, die du kontrollierst, 5 Schaden zu',
        direct: 'Erleide 1 direkten Schaden',
      },
      riverCanyon: {
        prompt: '{{card}}: Prüfe deine Vorräte',
        canteen: 'Du hast eine Feldflasche: Heile 3 Schaden von einem Ermittler hier',
        none: 'Du hast keine Feldflasche: Heile 1 Schaden von einem Ermittler hier',
      },
      bestLaidPlans: {
        prompt: '{{card}}: Du musst entweder',
        actions: 'Verliere 2 Aktionen',
        shuffle: 'Mische die oberste Karte des Begegnungsdecks in das Erkundungsdeck',
      },
      mergingTimelines: {
        prompt:
          '{{card}}: Lege die obersten 5 Karten deines Decks ab. Lege dann jede Karte aus deiner Hand ab, die denselben Titel hat wie eine davon. Mische jede so abgelegte Schwäche in dein Deck. Wie viele Karten hast du aus deiner Hand abgelegt?',
        none: 'Keine',
        matching1: '1 Karte: Verliere 1 Aktion',
        matching2: '2 Karten: Verliere 2 Aktionen',
        matching3: '3 Karten: Verliere 3 Aktionen',
        matching4: '4 Karten: Verliere 4 Aktionen',
        matching5: '5 oder mehr: Verliere alle Aktionen',
      },
      wrathOfYig: {
        prompt: '{{card}}: Du hast die Probe nicht bestanden',
        poisoned:
          'Bringe eine beiseitegelegte Vergiftet-Schwäche in deiner Bedrohungszone ins Spiel',
        damage: 'Erleide 2 Schaden',
      },
      riversideTemple: {
        prompt: '{{card}}: Prüfe deine Vorräte',
        chalk: 'Ein Ermittler hier hat Kreide: Nichts passiert',
        none: 'Niemand hier hat Kreide: Mische so viele Karten von oben vom Begegnungsdeck in das Erkundungsdeck, wie du Hinweise entdeckt hast',
      },
      waterfall: {
        prompt: '{{card}}: Mit einem Seil ermitteln?',
        rope: 'Ein Ermittler hier hat ein Seil: Schleier für diese Ermittlung um 3 reduzieren',
        none: 'Ohne Seil ermitteln',
      },
      trailOfTheDead: {
        prompt: '{{card}}: Prüfe deine Vorräte',
        binoculars: 'Ein Ermittler hier hat ein Fernglas: Nichts passiert',
        none: 'Niemand hier hat ein Fernglas: Nimm 1 Horror',
      },
      circuitousTrail: {
        prompt: '{{card}}: Prüfe deine Vorräte',
        compass: 'Ein Ermittler hier hat einen Kompass: keine zusätzlichen Kosten',
        none: 'Niemand hier hat einen Kompass: Gib 3 Ressourcen aus',
        cannotPay: 'Niemand hier hat einen Kompass: Ohne 3 Ressourcen passiert nichts',
      },
      arrowsFromTheTrees: {
        prompt: '{{card}}: Wie viele Verbündeten-Vorteilskarten kontrollierst du?',
        allies0: 'Keine: Erleide 1 Schaden',
        allies1: '1 Verbündeter: Erleide 2 Schaden',
        allies2: '2 Verbündete: Erleide 3 Schaden',
        allies3: '3 Verbündete: Erleide 4 Schaden',
      },
    },
    theUntamedWilds: {
      expeditionCamp: {
        prompt: '{{card}}: Prüfe deine Vorräte',
        map: 'Du hast eine Landkarte: Sieh dir die obersten 3 Karten des Erkundungsdecks an, lege 1 davon unter das Deck und die anderen 2 in beliebiger Reihenfolge obenauf',
        none: 'Du hast keine Landkarte, oder das Erkundungsdeck ist leer',
      },
      actTwo: {
        ichtacaLeadsTheWay: 'Merkt euch, dass „Ichtaca den Weg weist“.',
        foughtWithIchtaca: 'Merkt euch, dass ihr „mit Ichtaca gekämpft habt“.',
      },
      resolution: {
        poisoned:
          'Jeder Ermittler, der am Ende oder beim Ausscheiden eine Vergiftet-Schwäche in seiner Bedrohungszone hatte, nimmt sie in sein Deck (Limit 1 pro Deck). Hat Agenda 2 das Spiel beendet, gehören alle dazu, die sie besiegt hat. Sie zählt nicht zur Deckgröße.',
      },
    },
    theDoomOfEztli: {
      intoTheRuins: {
        prompt: '{{card}}: Prüft eure Vorräte',
        chalk: 'Ein Ermittler hat Kreide: Entfernt diesen Akt aus dem Spiel',
        none: 'Niemand hat Kreide: Legt diesen Akt in die Siegpunktanzeige (Rache 1)',
      },
      relicHolder: {
        prompt: '{{card}}: Hat der Ermittler mit dem Relikt der Zeitalter aufgegeben?',
        resigned: 'Er hat mit dem Relikt aufgegeben (Auflösung 1)',
        defeated: 'Er wurde mit ihm besiegt (Auflösung 3)',
      },
      entryway: {
        prompt: '{{card}}: Prüfe deine Vorräte',
        torches:
          'Du hast Fackeln: Wirf jede Verratskarte unter den obersten 2 Karten des Erkundungsdecks ab und mische es dann',
        none: 'Du hast keine Fackeln',
      },
      secretPassage: {
        prompt: '{{card}}: Du musst',
        wounds: '1 Schaden und 1 Horror nehmen',
        doom: '1 Verderben auf Secret Passage legen',
        rope: 'Du oder ein Ermittler dort hat ein Seil: dies ignorieren',
      },
      ancientHall: {
        prompt: '{{card}}: Am Ende der Runde',
        flip: '1 Hinweis auf ihr auf die Verderben-Seite drehen',
        cancel: 'Ein Ermittler dort gibt 3 Ressourcen aus, um das Drehen zu verhindern',
      },
      burialPit: {
        prompt: '{{card}}: Du musst',
        draw: 'Die obersten 2 Karten des Begegnungsdecks ziehen',
        mixed: 'Die oberste Karte des Begegnungsdecks ziehen und 1 Verderben auf Burial Pit legen',
        doom: '2 Verderben auf Burial Pit legen',
      },
      setup: {
        fromTheLog:
          'Lest die erste Einleitung, wenn ihr auf weitere Vorräte warten musstet, sonst die zweite. Ein Ermittler mit knappen Rationen beginnt mit 3 Ressourcen weniger. Jeder Ermittler mit einer Vergiftet-Schwäche in seinem Deck ist von Anfang an vergiftet: Legt eine beiseitegelegte Vergiftet-Schwäche in seine Bedrohungszone. Nach einer Wiederholung (Auflösung 4) legt für jedes Mal, das sie erreicht wurde, 1 Verderben auf den Eingang.',
      },
      resolution: {
        poisoned:
          'Jeder Ermittler, der am Ende oder beim Ausscheiden eine Vergiftet-Schwäche in seiner Bedrohungszone hatte, nimmt sie in sein Deck (Limit 1 pro Deck). Sie zählt nicht zur Deckgröße.',
        goBackOrDestroy:
          'Entscheidet gemeinsam. Zurück hinein (Auflösung 4): Spielt „Das Verderben von Eztli“ ab seinem Aufbau neu; übernehmt nichts von dem oben fürs Kampagnenlogbuch Vorgeschlagenen, auch nicht die Striche unter Yigs Zorn, nur das Trauma dieses Spiels, und erhaltet keine Erfahrung; wer getötet oder wahnsinnig wurde, wählt einen neuen Ermittler; jeder Ermittler, der am Ende oder beim Ausscheiden eine Vergiftet-Schwäche in seiner Bedrohungszone hatte, nimmt sie in sein Deck (Limit 1 pro Deck). Oder zerstört den Tempel (Auflösung 5): Notiert, dass ihr das Relikt der Zeitalter geborgen habt (ein Ermittler nimmt es in sein Deck, wo es nicht zur Deckgröße zählt); ist der Vorbote von Valusia noch im Spiel oder beiseitegelegt, notiert, dass er noch lebt, mit seinem Schaden; macht für jeden Rachepunkt in der Siegpunktezone einen Strich unter Yigs Zorn und zehn weitere; jeder Ermittler erhält die Siegpunkte in der Siegpunktezone als Erfahrung; jeder Ermittler, der am Ende oder beim Ausscheiden eine Vergiftet-Schwäche in seiner Bedrohungszone hatte, nimmt sie in sein Deck (Limit 1 pro Deck).',
      },
    },
    threadsOfFate: {
      setup: {
        relic: 'Wem haben die Ermittler das Relikt anvertraut?',
        relicWithAlejandro: 'Alejandro.',
        relicWithHarlan: 'Harlan Earnstone.',
        ichtaca: 'Ichtaca steht auf, um zu gehen. Was sagt der Ermittlungsleiter?',
        stopHer:
          '„Du gehst nirgendwohin, bevor du mir nicht sagst, was hier los ist.“ (In einer Kampagne kommt für den Rest der Kampagne 1 Kultisten-Marker in den Chaosbeutel.)',
        letHerGo: '„Wie du willst.“',
        ownPath:
          'Ihr habt Alejandro das Relikt nicht anvertraut und Ichtaca ohne Fragen gehen lassen. Seid ihr nur paranoid?',
        beWary:
          '„Wir sollten ihnen gegenüber vorsichtig sein.“ (Ihr geht euren eigenen Weg: für den Rest der Kampagne nimmt niemand Alejandro Vela oder Ichtaca ins Deck; wann immer ihr einen von beiden aufnehmen dürftet, erhält stattdessen jeder Ermittler 2 Erfahrung. In einer Kampagne verlassen alle Kultisten- und Steintafel-Marker den Chaosbeutel für 1 Älteres-Wesen-Marker.)',
        listenAfterAll: '„Vielleicht sollte ich doch auf sie hören …“',
        alejandro: 'Wie suchen die Ermittler nach Alejandro?',
        goToThePolice: 'Geht zur Polizei und meldet sein Verschwinden.',
        searchAlone: 'Sucht allein nach ihm.',
        fromTheDecks:
          'Nehmt vor dem Ziehen der Starthände Alejandro Vela und das Relikt der Zeitalter aus den Decks der Spieler und legt sie beiseite. Die Spieler wählen, welches Szenendeck sie vorrücken; sind weniger als drei Szenendecks im Spiel, legt ihr das zusätzliche Verderben, das die Agenden 1 und 2 verlangen, von Hand auf die nächste Agenda, wenn sie aufgedeckt wird.',
      },
      resolution: {
        removeRelic:
          'Das Relikt ist verschwunden: Entfernt das Relikt der Zeitalter für den Rest der Kampagne aus dem Deck, in dem es ist.',
        removeAlejandro:
          'Alejandro ist verschwunden: Entfernt Alejandro Vela für den Rest der Kampagne aus dem Deck, in dem er ist.',
      },
    },
    theBoundaryBeyond: {
      setup: {
        twoFewerCards:
          'Ichtaca tappt im Dunkeln: Jeder Ermittler beginnt dieses Szenario mit 2 Karten weniger auf der Starthand.',
        swapRelic:
          'Ihr habt das verschwundene Relikt gefunden: Der Ermittler mit dem Relikt der Zeitalter (… ein Gerät irgendeiner Art) im Deck tauscht es gegen das Relikt der Zeitalter (Es kommt der Zukunft zuvor).',
        removeRelic:
          'Das Relikt ist verschwunden: Entfernt das Relikt der Zeitalter (Es kommt der Zukunft zuvor) aus dem Spiel.',
        twoExtraResources:
          'Ihr habt Alejandro gerettet: Jeder Ermittler beginnt dieses Szenario mit 2 zusätzlichen Ressourcen.',
        noMulligan:
          'Euch ist das Benzin ausgegangen: Beim Ziehen der Starthände dürfen die Ermittler keinen Mulligan nehmen.',
        zocaloOrCoyoacan:
          'Jeder Ermittler beginnt nach eigener Wahl im Zócalo oder in Coyoacán: Zieht euren nach Coyoacán, wenn ihr dort beginnen wollt.',
        poisoned:
          'Jeder Ermittler mit einer Vergiftet-Schwäche in seinem Deck ist von Anfang an vergiftet: Legt eine beiseitegelegte Vergiftet-Schwäche in seine Bedrohungszone.',
      },
      coyoacan: {
        prompt: '{{card}}: Du musst entweder',
        damage: '1 Schaden nehmen',
        horror: '1 Horror nehmen',
      },
      windowToAnotherTime: {
        prompt: '{{card}}: Du musst entweder',
        shuffleBack: 'einen Uralten Ort im Spiel zurück in das Erkundungsdeck mischen',
        doom: '1 Verderben auf die aktuelle Agenda legen',
      },
      resolution: {
        harbinger:
          'Steht im Kampagnenlogbuch, dass der Vorbote noch lebt: Streicht das durch, wenn der Vorbote von Valusia in der Siegpunktezone ist; ist er noch im Spiel oder beiseitegelegt, ersetzt den Schaden in Klammern durch den Schaden, der jetzt auf ihm liegt.',
        poisoned:
          'Jeder Ermittler, der am Ende oder beim Ausscheiden eine Vergiftet-Schwäche in seiner Bedrohungszone hatte, nimmt sie in sein Deck (Limit 1 pro Deck). Sie zählt nicht zur Deckgröße.',
      },
    },
    heartOfTheEldersPartOne: {
      ants: {
        prompt: '{{card}}: für diesen Punkt, um den du versagt hast',
        hand: 'Wirf eine zufällige Karte aus deiner Hand ab',
        playArea: 'Wähle eine Karte aus deinem Spielbereich und wirf sie ab',
      },
      pitfall: {
        prompt: '{{card}}: Du musst entweder',
        jump: 'Lege eine Geschicklichkeitsprobe (3) ab, um über die Grube zu springen. Nimm für jeden Punkt, um den sie misslingt, 1 Schaden',
        shuffle: 'Mische diese Karte in das Erkundungsdeck',
      },
      mouthOfKnYan: {
        prompt: '{{card}}: Prüfe deine Vorräte',
        compass:
          'Du hast einen Kompass: Sieh dir die obersten 3 Karten des Erkundungsdecks an, lege 1 davon unter das Deck und die anderen 2 in beliebiger Reihenfolge obenauf',
        none: 'Du hast keinen Kompass, oder das Erkundungsdeck ist leer',
      },
      lookout: {
        prompt: 'Du bist die Wache der Gruppe: Prüfe deine Vorräte',
        binoculars: 'Du hast ein Fernglas: Dir passiert nichts',
        none: 'Du hast kein Fernglas: Lege Karten vom Begegnungsdeck ab, bis ein Gegner abgelegt wird, und bringe diesen Gegner an deinem Ort ins Spiel',
      },
      strangleweed: {
        prompt:
          '{{card}} hat einen Gelegenheitsangriff durchgeführt: Überprüfe deine Vorräte. Hast du ein Taschenmesser?',
        pocketknife: 'Ein Taschenmesser: Nichts passiert',
        none: 'Keines: Verliere alle übrigen Aktionen und beende deinen Zug. Diese Aktion wird noch ausgeführt',
      },
      stoneAltar: {
        prompt:
          '{{card}}: Enthülle einen zufälligen Chaosmarker aus dem Chaosbeutel, eurem eigenen oder dem der App (zieh diese Seite nach unten, um ihn zu erreichen). Welcher Marker ist es?',
        loseAnAction:
          'Älteres Zeichen, Schädel, Kultist, Steintafel, Älteres Wesen oder Automatischer Fehlschlag: Verliere 1 Aktion',
        takeHorror:
          'Älteres Zeichen, Schädel, Kultist, Steintafel, Älteres Wesen oder Automatischer Fehlschlag: Nimm 1 Horror, da du keine Aktion zu verlieren hast',
        noSymbol: 'Ein anderer Marker: Nichts passiert',
      },
      setup: {
        consult:
          'Lest die Einleitung. Spielt ihr dieses Szenario erneut, befragt dieselbe Person wie zuvor. Wen befragt ihr? Ichtaca (wenn ein Ermittler sie im Deck hat), Alejandro Vela (wenn ein Ermittler ihn im Deck hat) oder das Tagebuch der Expedition (wenn ein Ermittler es im Deck hat) oder niemanden: Der Ermittler mit dieser Karte beginnt das Szenario mit dieser Karte im Spiel.',
        fromTheLog:
          'Jeder Ermittler mit einer Vergiftet-Schwäche in seinem Deck ist von Anfang an vergiftet: Legt eine beiseitegelegte Vergiftet-Schwäche in seine Bedrohungszone. Ein Ermittler mit knappen Rationen beginnt mit 3 Ressourcen weniger.',
        noMulligan:
          'Euch ist auf dem Rückweg in den Dschungel das Benzin ausgegangen: Beim Ziehen der Starthände dürfen die Ermittler keinen Mulligan nehmen.',
        canteenClue:
          'Jeder Ermittler mit einer Feldflasche beginnt dieses Szenario mit 1 Hinweis aus dem Vorrat.',
        reachedActTwo:
          'Ihr habt Akt 2 schon erreicht: Rückt Akt 1 sofort vor, sodass seine andere Seite, Die geflügelte Schlange, im Maul von K’n-yan im Spiel ist.',
        pathsKnown:
          'Wie viele Pfade sind euch bekannt? Je mehr, desto schneller und leichter ist das Szenario: 4 oder 5 für ein schnelles, einfaches Spiel, 2 oder 3 für ein durchschnittliches, 0 oder 1 für die größte Herausforderung.',
        pathsKnown0: 'Kein Pfad.',
        pathsKnown1: '1 Pfad: 1 Säulenmarker auf dem Maul von K’n-yan.',
        pathsKnown2: '2 Pfade: 2 Säulenmarker auf dem Maul von K’n-yan.',
        pathsKnown3: '3 Pfade: 3 Säulenmarker auf dem Maul von K’n-yan.',
        pathsKnown4: '4 Pfade: 4 Säulenmarker auf dem Maul von K’n-yan.',
        pathsKnown5: '5 Pfade: 5 Säulenmarker auf dem Maul von K’n-yan.',
      },
      resolution: {
        poisoned:
          'Jeder Ermittler, der am Ende oder beim Ausscheiden eine Vergiftet-Schwäche in seiner Bedrohungszone hatte, nimmt sie in sein Deck (Limit 1 pro Deck). Sie zählt nicht zur Deckgröße.',
        noDeckChanges:
          'Zwischen Teil 1 und Teil 2 dürfen die Ermittler keine Erfahrung ausgeben und ihre Decks nicht ändern, außer Karten der Stufe 0 zu nehmen, um eine gültige Deckgröße zu behalten.',
      },
    },
    heartOfTheEldersPartTwo: {
      depthsBeneath: {
        prompt: '{{card}}: Prüfe deine Vorräte',
        map: 'Du hast eine Karte: Wirf jede Verratskarte unter den obersten 2 Karten des Erkundungsdecks ab und mische es dann',
        none: 'Du hast keine Karte',
      },
      darkHollow: {
        prompt: '{{card}}: Prüft die Vorräte aller Ermittler',
        map: 'Ein Ermittler hat eine Karte: Nichts passiert',
        none: 'Niemand hat eine Karte: Lege 1 weiteren Hinweis pro Ermittler darauf',
      },
      perilousGulch: {
        prompt: '{{card}}: Prüft die Vorräte der Ermittler dort',
        rope: 'Ein Ermittler dort hat ein Seil: Nichts passiert',
        none: 'Niemand dort hat ein Seil: Lege 1 Verderben darauf',
      },
      vastPassages: {
        binoculars: 'Erkunden (Fernglas vor Ort)',
        none: 'Erkunden (kein Fernglas vor Ort)',
      },
      scout: {
        prompt: 'Du bist der Späher der Gruppe: Prüfe deine Vorräte',
        chalk: 'Du hast Kreide: Dir passiert nichts',
        none: 'Du hast keine Kreide: Lege 1 Hinweis auf jeden Ort; mische dann deinen Ort in das Erkundungsdeck, außer du bist am Maul von K’n-yan, und bewege alle dort zu einem verbundenen Ort, der dem Maul am nächsten ist',
      },
      noTurningBack: {
        prompt: '{{card}}: Probe oder prüfe deine Vorräte',
        pickaxe: 'Du hast eine Spitzhacke: Wirf Kein Zurück ab',
        test: 'Lege eine Kampfprobe (3) ab und wirf die Karte bei Erfolg ab',
      },
      setup: {
        fromTheLog:
          'Jeder Ermittler mit einer Vergiftet-Schwäche in seinem Deck ist von Anfang an vergiftet: Legt eine beiseitegelegte Vergiftet-Schwäche in seine Bedrohungszone.',
      },
      resolution: {
        harbinger:
          'Steht im Kampagnenlogbuch, dass der Vorbote noch lebt: Streicht das durch, wenn der Vorbote von Valusia in der Siegpunktezone ist; ist er noch im Spiel oder beiseitegelegt, ersetzt den Schaden in Klammern durch den Schaden, der jetzt auf ihm liegt.',
        poisoned:
          'Jeder Ermittler, der am Ende oder beim Ausscheiden eine Vergiftet-Schwäche in seiner Bedrohungszone hatte, nimmt sie in sein Deck (Limit 1 pro Deck). Sie zählt nicht zur Deckgröße.',
      },
    },
    returnToTheDoomOfEztli: {
      snakePit: {
        prompt: '{{card}}: Dorthin bewegen oder nicht?',
        move: 'Bewege dich dorthin',
        stay: 'Ein Ermittler an deinem Ort hat ein Fernglas: Bleibe, wo du bist',
      },
    },
    returnToHeartOfTheEldersPartTwo: {
      depthsBeneath: {
        prompt: '{{card}}: Prüfe deine Vorräte',
        map: 'Du hast eine Karte: Wirf jede Verrats- und Gegnerkarte unter den obersten 2 Karten des Erkundungsdecks ab und mische es dann',
        none: 'Du hast keine Karte',
      },
      ruinsOfKnYan: {
        prompt: '{{card}}: Prüfe deine Vorräte',
        compass: 'Du hast einen Kompass: Entdecke hier 2 Hinweise',
        none: 'Du hast keinen Kompass',
      },
      swampCanteen: {
        prompt: '{{card}}: Prüfe deine Vorräte',
        canteen:
          'Du hast eine Feldflasche: Lege 1 Verderben hierher und notiere „Klebrige Substanz“ bei deinen Vorräten',
        none: 'Du hast keine Feldflasche',
      },
      swampPocketknife: {
        prompt: '{{card}}: Prüfe deine Vorräte',
        pocketknife: 'Du hast ein Taschenmesser: Nichts passiert',
        none: 'Du hast kein Taschenmesser: Verliere alle verbleibenden Aktionen und beende deinen Zug',
      },
      chthonianDepths: {
        prompt: '{{card}}: Prüft die Vorräte der Ermittler dort',
        torches: 'Ein Ermittler dort hat Fackeln: Nichts passiert',
        none: 'Niemand dort hat Fackeln: Lege 1 Verderben darauf',
      },
      treacherousDescent: {
        prompt: '{{card}}: Prüfe deine Vorräte',
        pickaxe: 'Du hast eine Spitzhacke: Der Ort erhält für den Rest des Spiels -2 Schleier',
        none: 'Du hast keine Spitzhacke',
      },
    },
    theCityOfArchives: {
      setup: {
        setAsideItems:
          'Bevor ihr Starthände zieht, legt jeder Ermittler alle einzigartigen Gegenstand-Vorteile aus seinem Deck und Spielbereich beiseite, aus dem Spiel, und Alejandro Vela, wenn er in seinem Deck ist. Sie existieren in dieser Zeit nicht.',
        captivity: 'Die Kreaturen befragen euch. Was entscheiden die Ermittler?',
        cooperate: 'Kooperiert und erzählt den Kreaturen alles, was ihr wisst.',
        resist: 'Weigert euch und leistet Widerstand gegen die Gefangenschaft.',
      },
      lostHumanity: {
        prompt:
          'Zähle die Karten auf deiner Hand, in deinem Deck und in deinem Ablagestapel zusammen, nachdem du Karten entfernt hast. Sind es weniger als 10?',
        enough: '10 oder mehr: Nichts passiert.',
        insane: 'Weniger als 10: Du wirst wahnsinnig.',
      },
      handsOfTen: {
        prompt: 'Hat jeder überlebende Ermittler 10 oder mehr Karten auf der Hand?',
        afterUpkeepDraw:
          'Direkt nach dem Ziehen in der Unterhaltsphase, vor dem Abwerfen auf das Handkartenlimit: Hatte jeder überlebende Ermittler 10 oder mehr Karten auf der Hand?',
        notYet: 'Noch nicht.',
        tenEach: 'Ja, jeder 10 oder mehr: Rückt Szene 3 vor.',
      },
      repossession: {
        action: '2 ziehen (1 Hinweis)',
        prompt:
          'Ziehe 2 Karten und zähle dann deine Handkarten. Sind es mehr, als dein Handkartenlimit erlaubt?',
        within: 'Nicht mehr als dein Handkartenlimit: Nichts weiter.',
        over: 'Mehr als dein Handkartenlimit: Ziehe 1 weitere Karte.',
      },
      cyclopeanVaults: {
        discard: 'Hand ohne Schwächen abwerfen',
        readAboutEarth: 'Merken (keine Handkarten)',
        draw: 'Bis auf 5 ziehen',
      },
      tasks: {
        foundTheProcess: 'Merkt euch, dass ihr „den Prozess gefunden“ habt.',
        dissectedAnOrgan: 'Merkt euch, dass ihr „ein Organ seziert“ habt.',
        interviewedASubject: 'Merkt euch, dass ihr „ein Subjekt befragt“ habt.',
        realizedWhatYearItIs: 'Merkt euch, dass ihr „erkannt“ habt, „welches Jahr wir haben“.',
        activatedTheDevice: 'Merkt euch, dass ihr „das Gerät aktiviert“ habt.',
        readAboutEarth: 'Merkt euch, dass ihr „über die Erde gelesen“ habt.',
        sawAFamiliarSpecimen: 'Merkt euch, dass ihr „eine vertraute Spezies gesehen“ habt.',
      },
    },
    theDepthsOfYoth: {
      setup: {
        yigsFury:
          'Wie viele Striche stehen unter Yigs Zorn? Je weniger, desto sicherer und leichter ist das Szenario.',
        yigsFury0: '0 Striche: Yig und jeder Grubenwächter werden aus dem Spiel entfernt.',
        yigsFury5: '5 Striche.',
        yigsFury10: '10 Striche: Das Spiel beginnt mit Agenda 2.',
        yigsFury14: '14 Striche: Das Spiel beginnt mit Agenda 3.',
        yigsFury17: '17 Striche: Das Spiel beginnt mit Agenda 4.',
        yigsFury20: '20 Striche: Das Spiel beginnt mit Agenda 5.',
        yigsFury21: '21 Striche: Das Spiel beginnt mit Agenda 6, Yig ist auf der Verfolgung.',
        removeIchtaca:
          'Ichtaca ist gegen euch: Entfernt Ichtaca für den Rest der Kampagne aus dem Deck, in dem sie ist.',
        removeRelic:
          'Ichtaca hat das Relikt genommen: Entfernt das Relikt der Zeitalter (Es kommt der Zukunft zuvor) für den Rest der Kampagne aus dem Deck, in dem es ist.',
        poisoned:
          'Jeder Ermittler mit einer Vergiftet-Schwäche in seinem Deck ist von Anfang an vergiftet: Legt eine beiseitegelegte Vergiftet-Schwäche in seine Bedrohungszone.',
        noMulligan:
          'Der Weg ist versperrt: Beim Ziehen der Starthände darf niemand einen Mulligan nehmen.',
      },
      journeyToTheNexus: {
        prompt:
          'Rundenende: Die Ermittler bei den Stufen von Yoth haben die Hinweise, die Szene 1 verlangt. Zur nächsten Tiefenstufe vorrücken? Achtung: Jeder Ermittler, der nicht bei den Stufen von Yoth ist, wird besiegt.',
        advance: 'Szene 1 vorrücken: eine Stufe tiefer.',
        stay: 'Noch nicht.',
      },
      ropeAtTheSteps: {
        prompt:
          'Die Ermittler bei den Stufen von Yoth haben 5 Hinweise pro Ermittler. Streicht ein Ermittler dort ein Seil, um eine Stufe weiter hinabzusteigen (einmal pro Spiel)?',
        crossOffRope: 'Seil streichen: 1 mehr auf die aktuelle Tiefenstufe.',
        noRope: 'Das Seil behalten.',
        crossedOff:
          'Das Seil bei den Stufen von Yoth wurde benutzt: Es wirkt nur einmal pro Spiel.',
      },
      strangeLiquid: {
        prompt: 'Du hast eine Feldflasche. Was machst du mit der seltsamen Flüssigkeit?',
        collect:
          'Das könnte nützlich sein: Merkt euch, dass ihr „eine seltsame Flüssigkeit gesammelt“ habt.',
        leave: 'Ich gehe nicht in die Nähe davon: keine Folgen.',
        remembered: 'Merkt euch, dass ihr „eine seltsame Flüssigkeit gesammelt“ habt.',
      },
      oneLevelDeeper: {
        prompt: 'Eine Stufe tiefer:',
        nexus: 'Der Nexus ist nah: Das Spiel endet mit Auflösung 2.',
        deeper:
          'Die Stufe wird zurückgesetzt: Jeder Ermittler, der nicht bei den Stufen von Yoth ist, bleibt zurück und ist besiegt, die anderen verlieren ihre Hinweise, jeder Gegner im Spiel kommt in den Verfolgungsbereich, und die Orte werden beiseitegelegt. Ein zufälliger Ort wird der neue Start, mit einem neuen Erkundungsdeck, und Szene 1 wird wieder umgedreht.',
      },
      resolution: {
        harbinger:
          'Ist der Vorbote von Valusia im Spiel, beiseitegelegt oder im Verfolgungsbereich, notiert im Kampagnenlogbuch, dass der Vorbote noch lebt, mit dem Schaden auf ihm in Klammern. Ist er in der Siegpunktezone, streicht diesen Eintrag.',
        poisoned:
          'Jeder Ermittler, der am Ende oder beim Ausscheiden eine Vergiftet-Schwäche in seiner Bedrohungszone hatte, nimmt sie in sein Deck (Limit 1 pro Deck). Sie zählt nicht zur Deckgröße.',
        injury:
          'Jeder Ermittler nimmt eine zufällige Basis-Schwäche mit dem Merkmal Verletzung aus der Sammlung in sein Deck.',
      },
    },
    shatteredAeons: {
      setup: {
        twoFewerCards:
          'Die Kohlebecken bleiben dunkel: Jeder Ermittler zieht 2 Karten weniger für seine Starthand.',
        vengeance:
          'Legt für je 10 Striche unter Yigs Zorn die oberste Karte des Decks des Ermittlungsleiters verdeckt in die Siegpunktezone. Jede dieser Karten hat Rache 1.',
        poisoned:
          'Jeder Ermittler mit einer Vergiftet-Schwäche in seinem Deck ist von Anfang an vergiftet: Legt eine beiseitegelegte Vergiftet-Schwäche in seine Bedrohungszone.',
      },
      creepingDarkness: {
        prompt: '{{card}}: Probe oder prüfe deine Vorräte',
        torches: 'Du hast Fackeln: Wirf Schleichende Dunkelheit ab',
        test: 'Lege eine Willenskraftprobe (3) ab und wirf sie bei Erfolg ab',
      },
      relicLost: {
        prompt:
          'Hatte ein gerade ausgeschiedener Ermittler das Relikt der Zeitalter auf der Hand, in seinem Deck, in seinem Ablagestapel oder in seiner Spielzone?',
        lost: 'Ja: Rückt zu Agenda 3b vor, Auflösung 4.',
        safe: 'Nein: Das Spiel geht weiter.',
      },
      itIsDone: {
        prompt:
          'Szene 4b, Es ist vollbracht: Welches Relikt der Zeitalter kontrollieren die Ermittler?',
        repossessThePast:
          'Relikt der Zeitalter (Lasse die Vergangenheit wiederaufleben): Auflösung 5.',
        otherRelic: 'Eine andere Version des Relikts der Zeitalter: Auflösung 1.',
        acceptedAnOffer:
          'Keines: Wir haben Ichtacas oder Alejandros Angebot angenommen und rücken zu „Das verlorene Paradies“ oder „Die Zeit ist angehalten“ vor.',
      },
      offer: {
        ichtaca: {
          accepted:
            'Merkt euch, dass ihr Ichtacas Angebot angenommen habt: Schlange-Gegner können euch nicht in einen Kampf verwickeln oder angreifen.',
          prompt: 'Ichtaca hört zu: Schließt ihr euch ihr an, um Valusias Ruhm wiederherzustellen?',
          refuse:
            'Ablehnen: Ichtaca bleibt, erschöpft und nicht in einen Kampf verwickelt, und ihr könnt nicht mehr mit ihr verhandeln.',
          accept:
            'Annehmen: Ichtaca und „Repariere das Zerbrochene“ verlassen das Spiel, und ihr rückt zu „Das verlorene Paradies“ vor. Ihr könnt nicht mehr mit Alejandro Vela verhandeln. Schlange-Gegner können euch nicht in einen Kampf verwickeln oder angreifen.',
        },
        alejandro: {
          accepted:
            'Merkt euch, dass ihr Alejandro Velas Angebot angenommen habt: Kultist-Gegner können euch nicht in einen Kampf verwickeln oder angreifen.',
          prompt: 'Alejandro Vela macht euch ein Angebot: Schließt ihr euch ihm an?',
          refuse:
            'Ablehnen: Alejandro Vela bleibt, erschöpft und nicht in einen Kampf verwickelt, und ihr könnt nicht mehr mit ihm verhandeln.',
          accept:
            'Annehmen: Alejandro Vela und „Repariere das Zerbrochene“ verlassen das Spiel, und ihr rückt zu „Die Zeit ist angehalten“ vor. Ihr könnt nicht mehr mit Ichtaca verhandeln. Kultist-Gegner können euch nicht in einen Kampf verwickeln oder angreifen.',
        },
      },
      resolution: {
        anotherTime:
          'Diese Ermittler leben nun in einer anderen Zeit: Sie können in keiner weiteren Kampagne gespielt werden.',
      },
    },
    turnBackTime: {
      setup: {
        crossOff:
          'Streicht im Kampagnenlogbuch jeden Eintrag nach den ersten drei: Eure Taten haben sie ungeschehen gemacht.',
        relics:
          'Nehmt das Relikt der Zeitalter (Lasse die Vergangenheit wiederaufleben) aus dem Deck seines Besitzers: Die App hat es beiseitegelegt. Entfernt das Relikt der Zeitalter (… ein Gerät irgendeiner Art) aus dem Spiel.',
        poisoned:
          'Jeder Ermittler mit einer Vergiftet-Schwäche in seinem Deck ist von Anfang an vergiftet: Legt eine beiseitegelegte Vergiftet-Schwäche in seine Bedrohungszone.',
      },
    },
    returnToThreadsOfFate: {
      setup: {
        anotherExpedition:
          'Die Ermittler wählen, wie sie dem heutigen Artikel im Arkham Advertiser über das Anwesen der Hastings in French Hill nachgehen:',
        findTheSource: 'Findet die Quelle, die der Artikel nennt.',
        findTheRoot: 'Findet die Wurzel des Problems.',
      },
      resolution: {
        harbinger:
          'Ist der Vorbote von Valusia in der Siegpunktezone, streicht im Kampagnenlogbuch „Der Vorbote lebt noch“. Ist er noch im Spiel oder beiseitegelegt, notiert den Schaden auf ihm in Klammern neben diesem Eintrag und ersetzt die Zahl, die dort steht.',
        actExperience:
          'Die 1 Erfahrung, die jeder Ermittler für jeden abgeschlossenen Akt erhalten hat, kann keine Karten kaufen: Sie darf nur Gift entfernen oder Trauma heilen oder beim Nachschub zu Vorratspunkten werden, wo sie zuerst ausgegeben wird. Dort darf jeder Ermittler bis zu 10 Erfahrung in Vorratspunkte umwandeln, 1 Punkt für je 2 Erfahrung: Zählt diese Punkte im Laden von Hand dazu.',
      },
    },
    returnToShatteredAeons: {
      unknowablePast: {
        prompt: '{{card}}: Du musst entweder',
        reveal:
          'Enthülle 4 Chaosmarker und nimm für jedes Symbol darunter außer dem Älteren Zeichen 1 Schaden und 1 Horror',
        discard:
          'Wähle 1 Karte aus deiner Hand, lege sie ab und mische diese Karte in das Erkundungsdeck',
      },
      unknowablePastSymbols: {
        prompt:
          '{{card}}: Enthülle 4 Chaosmarker aus dem Chaosbeutel, eurem eigenen oder dem der App (zieh diese Seite nach unten, um ihn zu erreichen). Wie viele Symbole Schädel, Kultist, Steintafel, Älteres Wesen und Automatischer Fehlschlag sind darunter?',
        none: 'Keines: Nichts passiert',
        symbols1: '1: Nimm 1 Schaden und 1 Horror',
        symbols2: '2: Nimm 2 Schaden und 2 Horror',
        symbols3: '3: Nimm 3 Schaden und 3 Horror',
        symbols4: '4: Nimm 4 Schaden und 4 Horror',
      },
    },
    returnToTheDepthsOfYoth: {
      perilsOfYoth: {
        prompt: '{{card}}: Du musst entweder',
        fail: 'Lege die Karte beiseite: Diese Erkundung schlägt fehl',
        horror:
          'Lege die Karte beiseite, nimm Horror in Höhe der aktuellen Tiefenstufe und erkunde weiter',
        damage:
          'Lege die Karte beiseite, nimm Schaden in Höhe der aktuellen Tiefenstufe und erkunde weiter',
      },
      resolution: {
        strangeLiquid: {
          question: 'Erinnert ihr euch, dass ihr „eine seltsame Flüssigkeit gesammelt“ habt?',
          collected:
            'Ja: Sie löst die klebrige Substanz auf und legt den Schlüssel von Eztli frei.',
          notCollected: 'Nein: Nichts geschieht.',
        },
      },
    },
  },
  scenarios: {
    theUntamedWilds: 'Die ungezähmte Wildnis',
    theDoomOfEztli: 'Das Verderben von Eztli',
    threadsOfFate: 'Fäden des Schicksals',
    theBoundaryBeyond: 'Die jenseitige Grenze',
    heartOfTheEldersPartOne: 'Das Herz der Älteren, Teil 1',
    heartOfTheEldersPartTwo: 'Das Herz der Älteren, Teil 2',
    theCityOfArchives: 'Die Archivstadt',
    theDepthsOfYoth: 'Die Tiefen von Yoth',
    shatteredAeons: 'Zerstörte Zeitalter',
    turnBackTime: 'Die Zeit zurückdrehen',
    returnToTheUntamedWilds: 'Rückkehr zu: Die ungezähmte Wildnis',
    returnToTheDoomOfEztli: 'Rückkehr zu: Das Verderben von Eztli',
    returnToThreadsOfFate: 'Rückkehr zu: Fäden des Schicksals',
    returnToTheBoundaryBeyond: 'Rückkehr zu: Die jenseitige Grenze',
    returnToHeartOfTheEldersPartOne: 'Rückkehr zu: Das Herz der Älteren, Teil 1',
    returnToHeartOfTheEldersPartTwo: 'Rückkehr zu: Das Herz der Älteren, Teil 2',
    returnToTheCityOfArchives: 'Rückkehr zu: Die Archivstadt',
    returnToTheDepthsOfYoth: 'Rückkehr zu: Die Tiefen von Yoth',
    returnToShatteredAeons: 'Rückkehr zu: Zerstörte Zeitalter',
    returnToTurnBackTime: 'Rückkehr zu: Die Zeit zurückdrehen',
  },
  campaigns: {
    theForgottenAge: 'Das vergessene Zeitalter',
    returnToTheForgottenAge: 'Rückkehr zu: Das vergessene Zeitalter',
  },
  story: {
    theForgottenAge: {
      interludes: {
        'the-forgotten-age-prologue': 'Prolog',
        'restless-nights': 'Unruhige Nächte',
        'expeditions-end': 'Das Ende der Expedition',
        'resupply-point': 'Nachschub',
        'the-drive-south': 'Die Fahrt nach Süden',
        'the-jungle-beckons': 'Der Ruf des Dschungels',
        'six-paths-known': 'Sechs bekannte Pfade',
        'those-held-captive': 'Die Gefangenen',
        'the-darkness': 'Die Dunkelheit',
        'the-forgotten-age-epilogue': 'Epilog',
      },
      epilogue:
        'Lest den Epilog im Kampagnenbuch: Die Ermittler haben die Zeit zurückgedreht, und „Die Zeit zurückdrehen“ folgt.',
      theDarkness: {
        swapRelic:
          'Letzte Dämmerung: Der Ermittler mit dem Relikt der Zeitalter (Es kommt der Zukunft zuvor) im Deck tauscht es gegen das Relikt der Zeitalter (Lasse die Vergangenheit wiederaufleben).',
      },
      thoseHeldCaptive: {
        revealOneToken:
          'Der Vorgang ging nach hinten los: Jeder Ermittler enthüllt einen zufälligen Chaosmarker. Älteres Zeichen oder +1: keine Folgen. Totenkopf oder jede andere Zahl: Nimm Außerkörperliche Erfahrung in dein Deck. Kultist, Schrifttafel, Älteres Wesen oder automatischer Fehlschlag: Nimm Außerkörperliche Erfahrung in dein Deck und nutze für den Rest der Kampagne Körper eines Yithianers als Ermittlerkarte.',
        revealTwoTokens:
          'Der Vorgang ging spektakulär nach hinten los: Jeder Ermittler enthüllt zwei zufällige Chaosmarker und handelt den ab, der in dieser Liste weiter unten steht. Älteres Zeichen oder +1: keine Folgen. Totenkopf oder jede andere Zahl: Nimm Außerkörperliche Erfahrung in dein Deck. Kultist, Schrifttafel, Älteres Wesen oder automatischer Fehlschlag: Nimm Außerkörperliche Erfahrung in dein Deck und nutze für den Rest der Kampagne Körper eines Yithianers als Ermittlerkarte.',
        removeAlejandro:
          'Ist Alejandro Vela im Deck eines Ermittlers, entfernt ihn für den Rest der Kampagne daraus.',
        custodian: {
          question: 'Kontrollierte ein Ermittler den Hüter, als „Die Archivstadt“ endete?',
          controlled: 'Ja, ein Ermittler kontrollierte den Hüter.',
          notControlled: 'Nein.',
        },
      },
      sixPathsKnown: {
        jungleBeckons:
          'Die Folgen von Der Ruf des Dschungels für das nächste Szenario (3 Ressourcen weniger bei knappen Rationen, der Hinweis der Feldflasche, kein Mulligan ohne Benzin) galten Teil 1. Der Kampagnenleitfaden sagt nicht, ob sie für Teil 2 gelten: Entscheidet gemeinsam.',
      },
      resupplyPoint: {
        hospital:
          'Vor der Abreise ein Besuch im St. Mary’s Hospital: Jeder Ermittler mit einer Vergiftet-Schwäche im Deck darf 3 Erfahrung ausgeben, um sie zu entfernen, und jeder Ermittler darf 5 Erfahrung ausgeben, um 1 körperliches oder geistiges Trauma zu entfernen.',
      },
      expeditionsEnd: {
        relic:
          'Zurück in Arkham entscheidet der Ermittlungsleiter, was mit dem Relikt der Zeitalter geschieht:',
        museum: 'Es gehört in ein Museum: Gebt es Alejandro, damit er es erforscht.',
        hide: 'Es ist zu gefährlich, um es auszustellen: Versteckt es bei Harlan Earnstone.',
        removeAlejandro: 'Ist Alejandro Vela im Deck eines Ermittlers, entfernt ihn daraus.',
      },
      lowOnRations:
        'Knappe Rationen: Wählt einen Ermittler, der das nächste Szenario mit 3 Ressourcen weniger beginnt.',
      medicineAndPoison:
        'Jeder Ermittler mit Medizin darf sie (in den Vorräten des Kampagnenlogbuchs) streichen, um eine Vergiftet-Schwäche aus dem Deck eines beliebigen Ermittlers zu entfernen. Jeder Ermittler, der danach noch eine Vergiftet-Schwäche im Deck hat, erleidet 1 körperliches Trauma.',
      expeditionLeader:
        'Spielt Ursula Downs, Leo Anderson oder Monterey Jack in dieser Kampagne mit, wählt einen von ihnen als Expeditionsleiter: Er beginnt die ersten beiden Szenarien als Ermittlungsleiter.',
      pathsKnown: 'Euch bekannte Pfade',
      harbingerDamage: 'Schaden auf dem Vorboten von Valusia',
      harbingerIsStillAlive: {
        yes: 'Der Vorbote lebt noch.',
        no: 'Der Vorbote von Valusia wurde besiegt.',
      },
      theJungleWatches: 'Der Dschungel wacht',
      outOfGas: { yes: 'Auf der Fahrt nach Süden ist euch das Benzin ausgegangen.' },
      ichtacaHasConfidence: { yes: 'Ichtaca vertraut euch.' },
      outOfGasInTheJungle: {
        yes: 'Auf dem Rückweg in den Dschungel ist euch das Benzin ausgegangen.',
      },
      mappedOutTheWayForward: { yes: 'Ihr habt den Weg nach vorn kartiert.' },
      ichtacasFaithRestored: { yes: 'Ichtacas Glaube ist wiederhergestellt.' },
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
      investigatorsRecoveredTheRelic: { yes: 'Ihr habt das Relikt der Zeitalter geborgen.' },
      alejandroRecoveredTheRelic: { yes: 'Alejandro hat das Relikt der Zeitalter geborgen.' },
      gaveRelicToAlejandro: { yes: 'Ihr habt das Relikt Alejandro gegeben.' },
      gaveRelicToHarlan: { yes: 'Ihr habt das Relikt Harlan Earnstone gegeben.' },
      earnedAlejandrosTrust: { yes: 'Ihr habt Alejandros Vertrauen gewonnen.' },
      alejandroOnHisOwn: { yes: 'Alejandro forscht allein weiter.' },
      listenedToIchtaca: { yes: 'Ihr habt Ichtacas Geschichte angehört.' },
      ichtacaLeftWithoutYou: { yes: 'Ichtaca ist ohne euch gegangen.' },
      recruitedHelpOfAnotherExpedition: {
        yes: 'Ihr habt die Hilfe einer anderen Expedition gewonnen.',
      },
      forgingOwnPath: { yes: 'Ihr geht euren eigenen Weg.' },
      foundTheMissingRelic: { yes: 'Ihr habt das verschwundene Relikt gefunden.' },
      relicIsMissing: { yes: 'Das Relikt ist verschwunden.' },
      rescuedAlejandro: { yes: 'Ihr habt Alejandro gerettet.' },
      alejandroIsMissing: { yes: 'Alejandro ist verschwunden.' },
      forgedABondWithIchtaca: { yes: 'Ihr habt mit Ichtaca ein Band geschmiedet.' },
      ichtacaIsInTheDark: { yes: 'Ichtaca tappt im Dunkeln.' },
      tasksCompleted: 'Erledigte Aufgaben auf Szene 2',
      cooperatedWithYithians: { yes: 'Ihr habt mit den Yithianern kooperiert.' },
      resistedCaptivity: { yes: 'Ihr habt euch der Gefangenschaft widersetzt.' },
      hadMemoriesExpunged: { yes: 'Eure Erinnerungen wurden gelöscht.' },
      processWasPerfected: { yes: 'Der Vorgang wurde perfektioniert.' },
      processWasSuccessful: { yes: 'Der Vorgang war erfolgreich.' },
      processBackfired: { yes: 'Der Vorgang ging nach hinten los.' },
      processBackfiredSpectacularly: { yes: 'Der Vorgang ging spektakulär nach hinten los.' },
      alejandroRemembersEverything: { yes: 'Alejandro erinnert sich an alles.' },
      alejandroIsSetAgainstYou: { yes: 'Alejandro ist gegen euch.' },
      theWayIsShut: { yes: 'Der Weg ist versperrt: kein Mulligan im nächsten Szenario.' },
      ichtacaIsSetAgainstYou: { yes: 'Ichtaca ist gegen euch.' },
      fellIntoTheDepths: { yes: 'Ihr seid in die Tiefe gestürzt.' },
      theNexusIsNear: { yes: 'Der Nexus ist nah.' },
      braziersAreLit: { yes: 'Die Kohlebecken brennen.' },
      braziersRemainUnlit: { yes: 'Die Kohlebecken bleiben dunkel.' },
      mendedTheTearInTime: { yes: 'Ihr habt den Riss in der Zeit geflickt.' },
      savedTheSerpents: { yes: 'Ihr habt die Schlangenmenschen in einer anderen Zeit gerettet.' },
      savedTheYithians: { yes: 'Ihr habt die Yithianer in einer anderen Zeit gerettet.' },
      fabricOfTimeUnwoven: { yes: 'Das Gewebe der Zeit ist aufgelöst.' },
      turnedBackTime: { yes: 'Ihr habt die Zeit zurückgedreht.' },
      sealedTheRelicOfAgesForever: {
        yes: 'Ihr habt das Relikt der Zeitalter für immer versiegelt.',
      },
    },
  },
} satisfies CampaignTexts;
