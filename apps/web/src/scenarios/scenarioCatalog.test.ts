import { describe, expect, it } from 'vitest';
import {
  cardDbWith,
  investigatorCardStats,
  investigatorCode,
  investigatorId,
  PlayTable,
  type InvestigatorCard,
} from '@arkham/engine';
import { appTexts as appDe } from '../i18n/de/app';
import { appTexts as appEn } from '../i18n/en/app';
import { newGameFacts, setupAnswers } from '../wizard/setupQuestions';
import { scenarioCatalog } from './scenarioCatalog';

/** The table `entry` sets up standalone for Alder alone, with the first answer to each setup question. */
function setUpStandalone(entry: (typeof scenarioCatalog)[number], alder: InvestigatorCard) {
  // A scenario played by stand-ins seats its first one; its card is among the catalog's cards.
  const code = entry.definition.standIns?.[0] ?? alder.code;
  return PlayTable.setUp(
    {
      cards: cardDbWith(entry.cards, [investigatorCardStats(alder)]),
      scenario: entry.definition,
    },
    {
      seed: 1,
      investigators: [{ id: investigatorId(code), code }],
      choices: setupAnswers(entry.definition.setup, newGameFacts(entry.definition, 'standard', 1)),
    },
  );
}

describe('scenarioCatalog', () => {
  const alder: InvestigatorCard = {
    code: investigatorCode('alder'),
    name: 'Alder',
    health: 6,
    sanity: 8,
    skills: { willpower: 3, intellect: 3, combat: 3, agility: 3 },
  };

  it.each(scenarioCatalog.map((entry) => ({ id: entry.id, entry })))(
    'sets up $id standalone with its catalog cards alone and the first answer to each setup question, the encounter deck shuffled',
    ({ entry }) => {
      const table = setUpStandalone(entry, alder);

      const encounterDeck = Object.values(table.state.cards).filter(
        (card) => card.zone.kind === 'encounterDeck',
      );
      expect(encounterDeck.length).toBeGreaterThan(0);
    },
  );

  // The header and the log name a scenario deck by `scenarioDecks.<deck>`; a missing one shows its key.
  it.each(scenarioCatalog.map((entry) => ({ id: entry.id, entry })))(
    'names each scenario deck $id sets up in English and German',
    ({ entry }) => {
      const decks = setUpStandalone(entry, alder).board.encounter.scenarioDecks.map(
        ({ deck }) => deck,
      );

      for (const deck of decks) {
        expect(appEn.scenarioDecks).toHaveProperty([deck]);
        expect(appDe.scenarioDecks).toHaveProperty([deck]);
      }
    },
  );
});
