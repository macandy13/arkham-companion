import { describe, expect, it } from 'vitest';
import { campaign, resolutionId, scenarioId } from '@arkham/engine';
import { CAMPAIGNS, SCENARIOS } from './registry';

describe('PlayableCampaign.guide', () => {
  const guided = CAMPAIGNS.flatMap(({ definition, guide }) =>
    guide ? definition.scenarios.map((id) => ({ campaign: definition.id, id, guide })) : [],
  );
  const resolutionsOf = (id: string) =>
    campaign.resolutionIds(
      SCENARIOS.find(({ definition }) => definition.id === id)?.definition.resolutions ?? {
        byId: {},
        none: [],
      },
    );

  it('covers The Forgotten Age', () => {
    expect(guided.map(({ campaign }) => campaign)).toContain('the-forgotten-age');
  });

  it.each(guided)('places every resolution of $id in its guide', ({ id, guide }) => {
    const passages = guide.scenarios[id];

    expect(Object.keys(passages?.resolutions ?? {})).toEqual(resolutionsOf(id));
  });

  it.each(guided)("sends $id's no resolution to one of its resolutions", ({ id, guide }) => {
    const none = guide.scenarios[id]?.noResolution;
    const sameAs = none && 'sameAs' in none ? [none.sameAs] : [];

    expect(resolutionsOf(id)).toEqual(expect.arrayContaining(sameAs));
  });

  it('starts Shattered Aeons without a resolution where the guide sends it: Resolution 4', () => {
    const guide = CAMPAIGNS.find(({ textKey }) => textKey === 'theForgottenAge')?.guide;

    expect(guide?.scenarios[scenarioId('shattered-aeons')]?.noResolution).toEqual({
      sameAs: resolutionId('R4'),
    });
  });
});
