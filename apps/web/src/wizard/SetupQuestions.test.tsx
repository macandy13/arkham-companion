// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { encounterSetCode, type SetupStep } from '@arkham/engine';
import { initI18n } from '../i18n';
import { SetupQuestions } from './SetupQuestions';
import { setupAnswers } from './setupQuestions';

/** A setup asking when to search: by day (the ghouls set) or after dark (the rats set). */
const searchTime: SetupStep = {
  kind: 'choose',
  key: 'Search the facility',
  options: [
    {
      key: 'During the day',
      steps: [{ kind: 'buildEncounterDeck', sets: [encounterSetCode('ghouls')] }],
    },
    {
      key: 'After dark',
      steps: [{ kind: 'buildEncounterDeck', sets: [encounterSetCode('rats')] }],
    },
  ],
};

describe('setupAnswers', () => {
  it.each<{ case: string; picked: Readonly<Record<string, string>>; answer: string }>([
    { case: 'no pick', picked: {}, answer: 'During the day' },
    { case: 'a pick', picked: { 'Search the facility': 'After dark' }, answer: 'After dark' },
    {
      case: 'a pick the question lacks',
      picked: { 'Search the facility': 'At dusk' },
      answer: 'During the day',
    },
  ])('answers with the first option or the pick, given $case', ({ picked, answer }) => {
    expect(setupAnswers([searchTime], picked)).toEqual({ 'Search the facility': answer });
  });

  it('answers nothing for a setup that asks nothing', () => {
    expect(setupAnswers([{ kind: 'byHand', textKey: 'Discard 2 cards' }])).toEqual({});
  });
});

describe('SetupQuestions', () => {
  // The keys have no translation, so i18next shows them as they are.
  beforeAll(() => initI18n('en'));
  afterEach(cleanup);

  it('asks the question with its first option picked until the players pick another', () => {
    render(<SetupQuestions setup={[searchTime]} picked={undefined} onChange={() => {}} />);

    const question = screen.getByRole('group', { name: 'Search the facility' });
    expect(question).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'During the day' })).toHaveProperty('checked', true);
    expect(screen.getByRole('radio', { name: 'After dark' })).toHaveProperty('checked', false);
  });

  it('hands on every answer when the players pick an option', () => {
    const onChange = vi.fn();
    render(<SetupQuestions setup={[searchTime]} picked={undefined} onChange={onChange} />);

    fireEvent.click(screen.getByRole('radio', { name: 'After dark' }));

    expect(onChange).toHaveBeenCalledWith({ 'Search the facility': 'After dark' });
  });
});
