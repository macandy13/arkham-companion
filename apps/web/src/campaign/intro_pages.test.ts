import { describe, expect, it } from 'vitest';
import type { IntroToRead } from '../story/story_passages';
import { introPages } from './intro_pages';

describe('introPages (Threads of Fate with the relic given to Harlan)', () => {
  const ichtaca = 'ichtaca';
  const stopHer = 'stopHer';
  const letHerGo = 'letHerGo';
  const ownPath = 'ownPath';
  const alejandro = 'alejandro';
  const section = (heading: string, more: Partial<IntroToRead> = {}): IntroToRead => ({
    found: { pdf: 'guide.pdf', passage: { page: 12, heading }, campaignTextKey: 'theForgottenAge' },
    open: true,
    ...more,
  });
  const intro = [
    section('Intro 1'),
    section('Intro 3', { asks: ichtaca }),
    section('Intro 4', { chosen: { question: ichtaca, answer: stopHer } }),
    section('Intro 5', { chosen: { question: ichtaca, answer: letHerGo } }),
    section('Intro 6', { asks: ownPath, chosen: { question: ichtaca, answer: letHerGo } }),
  ];
  const headingsOf = (pages: ReturnType<typeof introPages>) =>
    pages.sections.map(({ found }) => found.passage.heading);

  it('reads Intro 4 after stopping Ichtaca and leaves the setup its other question', () => {
    const pages = introPages(intro, { [ichtaca]: stopHer, [alejandro]: 'goToThePolice' });

    expect(headingsOf(pages)).toEqual(['Intro 1', 'Intro 3', 'Intro 4']);
    expect(pages.leftForSetup).toEqual([alejandro]);
  });

  it('reads Intro 5 and 6 after letting her go, Intro 6 asking about their own path', () => {
    const pages = introPages(intro, {
      [ichtaca]: letHerGo,
      [ownPath]: 'beWary',
      [alejandro]: 'goToThePolice',
    });

    expect(headingsOf(pages)).toEqual(['Intro 1', 'Intro 3', 'Intro 5', 'Intro 6']);
    expect(pages.leftForSetup).toEqual([alejandro]);
  });

  it('reads no section an answer picks when the setup doesn’t ask its question', () => {
    expect(headingsOf(introPages(intro, { [alejandro]: 'goToThePolice' }))).toEqual([
      'Intro 1',
      'Intro 3',
    ]);
  });
});
