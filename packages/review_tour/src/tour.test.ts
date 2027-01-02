import { describe, expect, it } from 'vitest';
import { parseTour } from './tour.ts';

function body(tour: unknown): string {
  return `Why this PR exists.\n\n<!-- review-tour\n${JSON.stringify(tour)}\n-->\n`;
}

describe('parseTour', () => {
  it('reads the block from anywhere in the body', () => {
    const tour = parseTour(
      body({
        problem: 'Two commands dealt the same attack.',
        concept: 'One command for every attack.',
        questions: [{ text: 'Keep the old name?', picked: 'no' }],
        pictures: ['shots/board.spec.ts/board.png'],
      }),
    );

    expect(tour).toEqual({
      problem: 'Two commands dealt the same attack.',
      concept: 'One command for every attack.',
      questions: [{ text: 'Keep the old name?', picked: 'no' }],
      pictures: ['shots/board.spec.ts/board.png'],
    });
  });

  it('is undefined for a body without a block', () => {
    expect(parseTour('Why this PR exists.')).toBeUndefined();
  });

  it('skips a mention of the block inside a line', () => {
    const tour = parseTour(
      `The body holds \`<!-- review-tour {…} -->\`.\n${body({ concept: 'A.' })}`,
    );

    expect(tour?.concept).toBe('A.');
  });

  it('reads missing lists as empty and leaves missing optional fields out', () => {
    expect(parseTour(body({ concept: 'A rename.' }))).toEqual({
      concept: 'A rename.',
      questions: [],
      pictures: [],
    });
  });

  it('reads past the stops, evidence and rest of a tour written before they were dropped', () => {
    const tour = parseTour(
      body({
        concept: 'One command for every attack.',
        questions: [{ text: 'Keep the old name?', stop: 1 }],
        stops: [{ title: 'The new command', text: 'Its kind says which attack.' }],
        evidence: [{ claim: 'It works.', test: 'attacks.test.ts › ready' }],
        rest: ['Tests gain a `kind`.'],
      }),
    );

    expect(tour).toEqual({
      concept: 'One command for every attack.',
      questions: [{ text: 'Keep the old name?' }],
      pictures: [],
    });
  });

  it.each([
    ['not JSON', '<!-- review-tour { concept: 1 } -->', 'not valid JSON'],
    ['no concept', body({ problem: 'P.' }), 'concept must be a non-empty string'],
    [
      'an empty problem',
      body({ problem: ' ', concept: 'A.' }),
      'problem must be a non-empty string',
    ],
    ['pictures not a list', body({ concept: 'A.', pictures: 'a.png' }), 'pictures must be a list'],
    [
      'more than three pictures',
      body({ concept: 'A.', pictures: ['a.png', 'b.png', 'c.png', 'd.png'] }),
      'pictures names 4 goldens; pick the 3 that show the change best',
    ],
    [
      'a question without text',
      body({ concept: 'A.', questions: [{ picked: 'yes' }] }),
      'questions[0].text must be a non-empty string',
    ],
    [
      'a misnamed top-level field',
      body({ concept: 'A.', picture: 'shots/game_screen.spec.ts/zoom.png' }),
      'the tour has unknown field picture; its fields are problem, concept, questions, pictures, noPicture',
    ],
  ])('rejects %s', (_case, text, message) => {
    expect(() => parseTour(text)).toThrow(message);
  });
});
