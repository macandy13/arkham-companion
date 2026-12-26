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
    theMiskatonicMuseum: {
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
  },
  scenarios: {
    extracurricularActivity: 'Aktivitäten außerhalb des Lehrplans',
    theHouseAlwaysWins: 'Das Haus gewinnt immer',
    theMiskatonicMuseum: 'Das Miskatonic-Museum',
    theEssexCountyExpress: 'Der Essex-County-Express',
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
      failedToRecoverTheNecronomicon: { yes: 'Ihr konntet das Necronomicon nicht zurückholen.' },
      destroyedTheNecronomicon: { yes: 'Ihr habt das Necronomicon zerstört.' },
      tookCustodyOfTheNecronomicon: { yes: 'Ihr habt das Necronomicon an euch genommen.' },
      necronomiconWasStolen: { yes: 'Das Necronomicon wurde gestohlen.' },
      investigatorsWereDelayed: { yes: 'Ihr wurdet auf dem Weg nach Dunwich aufgehalten.' },
      naomiHasTheInvestigatorsBack: { yes: 'Naomi steht hinter euch.' },
    },
  },
} satisfies CampaignTexts;
