import { describe, expect, it } from 'vitest';
import { candidatesFromLint } from './candidates.ts';

describe('candidatesFromLint', () => {
  it.each([
    {
      ruleId: 'complexity',
      message: "Function 'open' has a complexity of 21. Maximum allowed is 15.",
      expected: {
        kind: 'complexity',
        measure: 21,
        limit: 15,
        name: 'open',
        detail: "Function 'open' has a complexity of 21.",
      },
    },
    {
      ruleId: 'max-lines-per-function',
      message: "Method 'answeredTest' has too many lines (88). Maximum allowed is 80.",
      expected: { kind: 'long_function', measure: 88, limit: 80, name: 'answeredTest' },
    },
    {
      ruleId: 'max-lines',
      message: 'File has too many lines (614). Maximum allowed is 500.',
      expected: {
        kind: 'long_file',
        measure: 614,
        limit: 500,
        detail: 'File has too many lines (614).',
      },
    },
    {
      ruleId: 'max-depth',
      message: 'Blocks are nested too deeply (5). Maximum allowed is 4.',
      expected: { kind: 'deep_nesting', measure: 5, limit: 4 },
    },
    {
      ruleId: 'max-params',
      message: "Function 'pickDecision' has too many parameters (8). Maximum allowed is 5.",
      expected: { kind: 'many_params', measure: 8, limit: 5, name: 'pickDecision' },
    },
  ])('reads the measure and limit of a $ruleId finding', ({ ruleId, message, expected }) => {
    const results = [
      {
        filePath: '/repo/packages/engine/src/reducer.ts',
        messages: [{ ruleId, message, line: 90 }],
      },
    ];

    const [candidate] = candidatesFromLint(results, '/repo');

    expect(candidate).toMatchObject({
      file: 'packages/engine/src/reducer.ts',
      line: 90,
      ...expected,
    });
  });

  it('leaves out a function without a name unnamed', () => {
    const message = 'Arrow function has too many lines (372). Maximum allowed is 80.';
    const results = [
      {
        filePath: '/repo/apps/web/src/state/appStore.ts',
        messages: [{ ruleId: 'max-lines-per-function', message, line: 501 }],
      },
    ];

    const [candidate] = candidatesFromLint(results, '/repo');

    expect(candidate?.name).toBeUndefined();
  });

  it('ignores findings of rules the scan does not set', () => {
    const results = [
      {
        filePath: '/repo/packages/engine/src/reducer.ts',
        messages: [
          { ruleId: 'no-unused-vars', message: "'unused' is defined but never used.", line: 3 },
        ],
      },
    ];

    expect(candidatesFromLint(results, '/repo')).toEqual([]);
  });
});
