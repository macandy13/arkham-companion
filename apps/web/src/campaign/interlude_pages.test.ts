import { describe, expect, it } from 'vitest';
import type { ProposedChange, StepQuestion } from '@arkham/engine';
import type { SectionToRead } from '../story/story_passages';
import { interludePages } from './interlude_pages';

/** A section of an invented guide, tied to `step` and picked by `recorded` when given. */
function section(heading: string, tied: { step?: number; recorded?: string } = {}): SectionToRead {
  return {
    found: { pdf: 'guide.pdf', passage: { page: 7, heading }, campaignTextKey: 'invented' },
    open: true,
    ...tied,
  };
}

/** The change recording the story flag `key`. */
function recorded(key: string): ProposedChange {
  return {
    kind: 'command',
    command: { type: 'RecordStory', key, value: { kind: 'flag', value: true } },
  };
}

const whereTheRelicGoes: StepQuestion = {
  questionKey: 'relic',
  options: ['museum', 'hide'],
};

/** What the pages show: each section's heading or "—", its changes, answers and question. */
function outline(pages: ReturnType<typeof interludePages>) {
  return pages.map(({ section: read, changes, answers, question, summary, answeredHere }) => ({
    read: read?.found.passage.heading ?? '—',
    changes: [changes.from, changes.to],
    answers: [answers.from, answers.to],
    ...(question && { asks: question.questionKey }),
    ...(summary && { summary }),
    ...(answeredHere && { answeredHere }),
  }));
}

describe('interludePages', () => {
  it('shows each step’s changes right after the section tied to it, the rest on the last page', () => {
    const walk = {
      changes: [recorded('sleptWell'), recorded('ateWell'), recorded('keptWatch')],
      stepEnds: [1, 2, 3],
      answerEnds: [0, 0, 0],
    };

    const pages = interludePages(
      [
        section('Restful Sleep', { step: 0 }),
        section('Shapes in the Trees'),
        section('Rations', { step: 1 }),
      ],
      walk,
    );

    expect(outline(pages)).toEqual([
      { read: 'Restful Sleep', changes: [0, 1], answers: [0, 0] },
      { read: 'Shapes in the Trees', changes: [1, 1], answers: [0, 0] },
      { read: 'Rations', changes: [1, 2], answers: [0, 0] },
      { read: '—', changes: [2, 3], answers: [0, 0], summary: true },
    ]);
  });

  it('ends with the section that leads to the open question, as what follows hangs on it', () => {
    const walk = {
      changes: [],
      stepEnds: [0],
      answerEnds: [0],
      question: whereTheRelicGoes,
    };

    const pages = interludePages(
      [
        section('Expedition’s End 1', { step: 0 }),
        section('Expedition’s End 2', { step: 0, recorded: 'toTheMuseum' }),
        section('Expedition’s End 4'),
      ],
      walk,
    );

    expect(outline(pages)).toEqual([
      { read: 'Expedition’s End 1', changes: [0, 0], answers: [0, 0], asks: 'relic' },
    ]);
  });

  it('asks on the first section of a step and shows its changes on the one the museum answer picks', () => {
    const walk = {
      changes: [recorded('toTheMuseum'), recorded('earnedTrust')],
      stepEnds: [2],
      answerEnds: [1],
    };

    const pages = interludePages(
      [
        section('Expedition’s End 1', { step: 0 }),
        section('Expedition’s End 2', { step: 0, recorded: 'toTheMuseum' }),
        section('Expedition’s End 3', { step: 0, recorded: 'hidden' }),
        section('Expedition’s End 4'),
      ],
      walk,
    );

    expect(outline(pages)).toEqual([
      { read: 'Expedition’s End 1', changes: [0, 0], answers: [0, 1] },
      { read: 'Expedition’s End 2', changes: [0, 2], answers: [1, 1] },
      { read: 'Expedition’s End 4', changes: [2, 2], answers: [1, 1] },
      { read: '—', changes: [2, 2], answers: [1, 1], summary: true },
    ]);
  });

  it('asks on a page of its own when only the sections its answer picks are tied to the step', () => {
    const walk = {
      changes: [recorded('processWasPerfected')],
      stepEnds: [1, 1],
      answerEnds: [0, 0],
      question: { questionKey: 'custodian', options: ['controlled', 'notControlled'] },
    };

    const pages = interludePages(
      [
        section('A Mind Recovered', { step: 1, recorded: 'remembers' }),
        section('Forever Lost', { step: 1, recorded: 'setAgainstYou' }),
      ],
      walk,
    );

    expect(outline(pages)).toEqual([
      { read: '—', changes: [0, 1], answers: [0, 0], asks: 'custodian' },
    ]);
  });

  it('asks again where A Mind Recovered stands, once answered, as its question had a page of its own', () => {
    const walk = {
      changes: [recorded('processWasPerfected'), recorded('remembers')],
      stepEnds: [1, 2],
      answerEnds: [0, 1],
    };

    const pages = interludePages(
      [
        section('A Mind Recovered', { step: 1, recorded: 'remembers' }),
        section('Forever Lost', { step: 1, recorded: 'setAgainstYou' }),
      ],
      walk,
    );

    expect(outline(pages)).toEqual([
      { read: 'A Mind Recovered', changes: [0, 2], answers: [0, 1], answeredHere: true },
      { read: '—', changes: [2, 2], answers: [1, 1], summary: true },
    ]);
  });

  it('shows the check of the supplies on a page before the section those left short read', () => {
    const walk = {
      changes: [recorded('sleptWell'), recorded('provisionsCrossedOff')],
      stepEnds: [1, 2],
      answerEnds: [0, 0],
    };

    const pages = interludePages(
      [
        section('Restful Sleep', { step: 0 }),
        { ...section('Low on Rations', { step: 1 }), checksFirst: true },
      ],
      walk,
    );

    expect(outline(pages)).toEqual([
      { read: 'Restful Sleep', changes: [0, 1], answers: [0, 0] },
      { read: '—', changes: [1, 2], answers: [0, 0] },
      { read: 'Low on Rations', changes: [2, 2], answers: [0, 0] },
      { read: '—', changes: [2, 2], answers: [0, 0], summary: true },
    ]);
  });

  it.each([
    {
      walked: 'with a question open',
      walk: { changes: [], stepEnds: [0], answerEnds: [0], question: whereTheRelicGoes },
      last: { read: '—', changes: [0, 0], answers: [0, 0], asks: 'relic' },
    },
    {
      walked: 'once answered',
      walk: { changes: [recorded('hidden')], stepEnds: [1], answerEnds: [1] },
      last: { read: '—', changes: [0, 1], answers: [0, 1], summary: true, answeredHere: true },
    },
  ])('has only the last page without sections, $walked', ({ walk, last }) => {
    expect(outline(interludePages([], walk))).toEqual([last]);
  });
});
