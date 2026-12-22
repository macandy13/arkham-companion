import type { CampaignTexts } from '../index';

/** The Circle Undone's German strings: its name, its scenarios and the steps done by hand. The names stay English until the German printing's titles are checked. */
export const theCircleUndoneTexts = {
  scenario: {
    disappearanceAtTheTwilightEstate: {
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
          'Falls „The Night Howls“ vorgerückt ist: Jeder dadurch besiegte Ermittler fügt seinem Deck eine zufällige Basis-Schwäche mit Omen oder Fluch hinzu oder erleidet 1 mentales Trauma, falls er das nicht kann.',
        upgradeDecks: 'Jeder Ermittler gibt Erfahrung für Verbesserungen seines Decks aus.',
      },
    },
  },
  scenarios: {
    disappearanceAtTheTwilightEstate: 'Disappearance at the Twilight Estate',
    theWitchingHour: 'The Witching Hour',
  },
  campaigns: { theCircleUndone: 'The Circle Undone' },
  story: {
    theCircleUndone: {
      interludes: { 'your-fate': 'Die Tarot-Lesung' },
      yourFate: {
        question:
          'Anna Kaslow hat dein Schicksal in den Karten gelesen. Der Ermittlungsleiter muss entscheiden:',
        accept: '„Was kann ich tun, um diesem Schicksal zu entgehen?“ (Schicksal annehmen)',
        reject: '„Das ist Unsinn.“ (Schicksal ablehnen)',
        addTarot:
          'Beide Karten bekommt der Ermittlungsleiter: Wähle ihn für beide. Bevor er seine Starthand für The Witching Hour zieht, fügt er Der Turm · XVI und As der Stäbe seinem Deck hinzu, falls er sie hat. Sie zählen nicht zur Deckgröße.',
      },
      acceptedYourFate: { yes: 'Ihr habt euer Schicksal angenommen.' },
      rejectedYourFate: { yes: 'Ihr habt euer Schicksal abgelehnt.' },
      witchesSpellWasBroken: {
        yes: 'Der Zauber der Hexen wurde gebrochen.',
        no: 'Der Zauber der Hexen wurde gewirkt.',
      },
      mementosDiscovered: 'Entdeckte Andenken',
    },
  },
} satisfies CampaignTexts;
