import { describe, expect, it } from 'vitest';
import { deploymentOf, isPreviewBuild } from './buildInfo';

describe('deploymentOf', () => {
  it.each([
    { base: '/arkham-companion/', deployment: { kind: 'live' } },
    {
      base: '/arkham-companion/pr-preview/pr-1970/',
      deployment: { kind: 'preview', pullRequest: 1970 },
    },
    { base: '/', deployment: { kind: 'local' } },
  ])('tells $base as $deployment.kind', ({ base, deployment }) => {
    expect(deploymentOf(base)).toEqual(deployment);
  });
});

describe('isPreviewBuild', () => {
  it.each([
    ['/arkham-companion/', false],
    ['/', false],
    ['/arkham-companion/pr-preview/pr-1970/', true],
  ])('base %s → %s', (base, preview) => {
    expect(isPreviewBuild(base)).toBe(preview);
  });
});
