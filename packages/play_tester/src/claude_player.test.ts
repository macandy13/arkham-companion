import { describe, expect, it } from 'vitest';
import {
  blankLocation,
  cardName,
  fixed,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
} from '@arkham/engine';
import { claudePlayerStep, type StepPrompt } from './claude_player';
import { DeckBot } from './deck_bot';
import { SeededRandom } from './run';

const alice = investigatorId('alice');
const hall = instanceId('hall');
const easy_study = instanceId('easy_study');
const hard_study = instanceId('hard_study');

describe('the step the Claude player takes', () => {
  /**
   * Alice, intellect 2, without cards, in a hall between two studies with a clue each: one of
   * shroud 0, one of shroud 9, which she cannot pass on the bag's only token, 0.
   */
  const table = PlayTable.start(
    newGame()
      .withChaosBag(['0'])
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withLocation(easy_study, blankLocation('easy_study', { shroud: 0, clues: fixed(1) }), {
        revealed: true,
        clues: 1,
      })
      .withLocation(hard_study, blankLocation('hard_study', { shroud: 9, clues: fixed(1) }), {
        revealed: true,
        clues: 1,
      })
      .withConnection(hall, easy_study)
      .withConnection(hall, hard_study)
      .withInvestigator(alice, {
        locationId: hall,
        skills: { willpower: 2, intellect: 2, combat: 2, agility: 2 },
      })
      .withTurnOf(alice),
  );
  const toEasyStudy = { verb: 'moveTo', investigator: cardName('alice'), location: easy_study };
  const toHardStudy = { verb: 'moveTo', investigator: cardName('alice'), location: hard_study };

  it('shows Claude the board and the steps the goal bot would take, and plays its pick', async () => {
    const asked: StepPrompt[] = [];
    const step = await claudePlayerStep(
      table,
      new SeededRandom(1),
      new DeckBot(new Map()),
      async (prompt) => {
        asked.push(prompt);
        return prompt.steps.findIndex(
          (offered) => 'location' in offered && offered.location === hard_study,
        );
      },
      [],
    );

    expect(step).toEqual(toHardStudy);
    expect(asked[0]?.board).toBe(table.formatted());
    expect(asked[0]?.steps).toContainEqual(toEasyStudy);
    expect(asked[0]?.steps).toContainEqual(toHardStudy);
  });

  it.each([
    { answer: 'no answer', choice: undefined },
    { answer: 'a number past the steps', choice: 99 },
  ])('leaves the pick to the lookahead bot on $answer', async ({ choice }) => {
    const step = await claudePlayerStep(
      table,
      new SeededRandom(1),
      new DeckBot(new Map()),
      async () => choice,
      [],
    );

    expect(step).toEqual(toEasyStudy);
  });
});
