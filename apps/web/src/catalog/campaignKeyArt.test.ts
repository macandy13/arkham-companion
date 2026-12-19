import { describe, expect, it } from 'vitest';
import { campaignDefinitionId } from '@arkham/engine';
import { campaignKeyArt } from './campaignKeyArt';

describe('campaignKeyArt', () => {
  it('gives Return to the Night of the Zealot the key art of Night of the Zealot’s box', () => {
    const original = campaignKeyArt(campaignDefinitionId('night-of-the-zealot'));

    expect(original).toBeDefined();
    expect(campaignKeyArt(campaignDefinitionId('return-to-the-night-of-the-zealot'))).toBe(
      original,
    );
  });
});
