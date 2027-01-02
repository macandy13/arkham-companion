import { describe, expect, it } from 'vitest';
import { resolutionId, scenarioId } from '@arkham/engine';
import { guidePageUrl, passageFor } from './story_passages';

describe('passageFor', () => {
  const forgottenAgeGuide =
    'https://cdn.svc.asmodee.net/production-fantasyflightgames/uploads/2026/09/ahc73_campaign_guide_v2-compressed.pdf';

  it.each([
    [
      "The Untamed Wilds' Resolution 2",
      'the-untamed-wilds',
      { kind: 'resolution', id: resolutionId('R2') },
      { page: 6, heading: 'Resolution 2' },
    ],
    [
      "The Untamed Wilds' own passage without a resolution",
      'the-untamed-wilds',
      { kind: 'noResolution' },
      { page: 5, heading: 'If no resolution was reached' },
    ],
    [
      'the resolution Shattered Aeons sends no resolution to',
      'shattered-aeons',
      { kind: 'noResolution' },
      { page: 36, heading: 'Resolution 4' },
    ],
  ] as const)('finds %s', (_, scenario, outcome, passage) => {
    expect(passageFor(scenarioId(scenario), outcome)).toEqual({
      pdf: forgottenAgeGuide,
      passage,
      campaignTextKey: 'theForgottenAge',
    });
  });

  it.each([
    ['a campaign without a guide in the app', 'the-gathering', { kind: 'noResolution' }],
    [
      'a resolution the guide has no place for',
      'the-untamed-wilds',
      { kind: 'resolution', id: resolutionId('R9') },
    ],
    [
      'no resolution where the guide picks one by how the game ended',
      'the-doom-of-eztli',
      { kind: 'noResolution' },
    ],
  ] as const)('finds nothing for %s', (_, scenario, outcome) => {
    expect(passageFor(scenarioId(scenario), outcome)).toBeUndefined();
  });

  it('opens the guide at the passage’s page', () => {
    const found = passageFor(scenarioId('threads-of-fate'), {
      kind: 'resolution',
      id: resolutionId('R1'),
    });

    expect(found && guidePageUrl(found)).toBe(`${forgottenAgeGuide}#page=15`);
  });
});
