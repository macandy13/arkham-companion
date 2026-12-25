import type { CampaignTexts } from '../index';

/** The Dunwich Legacy's German strings: its name, its scenarios and its log. */
export const theDunwichLegacyTexts = {
  scenario: {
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
  },
  scenarios: {
    extracurricularActivity: 'Aktivitäten außerhalb des Lehrplans',
    theHouseAlwaysWins: 'Das Haus gewinnt immer',
  },
  campaigns: { theDunwichLegacy: 'Das Vermächtnis von Dunwich' },
  // The campaign notes in our own words, not the campaign guide's.
  story: {
    theDunwichLegacy: {
      interludes: {
        'dunwich-prologue': 'Prolog',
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
      naomiHasTheInvestigatorsBack: { yes: 'Naomi steht hinter euch.' },
    },
  },
} satisfies CampaignTexts;
