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
  },
  scenarios: { disappearanceAtTheTwilightEstate: 'Disappearance at the Twilight Estate' },
  campaigns: { theCircleUndone: 'The Circle Undone' },
  story: { theCircleUndone: {} },
} satisfies CampaignTexts;
