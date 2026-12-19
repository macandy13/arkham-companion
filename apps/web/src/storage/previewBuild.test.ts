import { describe, expect, it } from 'vitest';
import { isPreviewBuild } from './previewBuild';

describe('isPreviewBuild', () => {
  it.each([
    ['/arkham-companion/', false],
    ['/', false],
    ['/arkham-companion/pr-preview/pr-1970/', true],
  ])('base %s → %s', (base, preview) => {
    expect(isPreviewBuild(base)).toBe(preview);
  });
});
